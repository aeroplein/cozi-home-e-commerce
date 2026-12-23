import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync, backup } from "node:sqlite";
import { Store, SCHEMA_VERSION, hash } from "./store.mjs";
import { restoreBackup } from "./restore.mjs";
import {
  customer,
  fixture,
  orderBodyFromCart,
  prepareCartOrder,
} from "./test-support.mjs";

test("GET /api/cart is pure read: no session minted when anonymous and no silent deletes on stock/status changes", async (t) => {
  const { client, store, product } = await fixture(t);
  const shopper = client();

  const anon = await shopper.call("/api/cart");
  assert.equal(anon.response.status, 200);
  assert.equal(anon.data.hasSession, false);
  assert.equal(anon.data.version, 0);
  assert.deepEqual(anon.data.items, []);
  assert.equal(anon.response.headers.get("set-cookie"), null);
  assert.equal(
    store.db.prepare("SELECT count(*) n FROM guest_sessions").get().n,
    0,
  );

  // Add 2 items
  const added = await shopper.call("/api/cart/items", "POST", {
    variantId: product.variants[0].id,
    quantity: 2,
    expectedVersion: 0,
  });
  assert.equal(added.response.status, 200);
  assert.equal(added.data.version, 1);

  // Reduce stock to 1 in DB -> GET must NOT mutate cart_items, must expose availability warning
  const updated = structuredClone(product);
  updated.variants[0].stockQuantity = 1;
  (await store.saveProduct(updated, updated.id));

  const afterStockDrop = await shopper.call("/api/cart");
  assert.equal(afterStockDrop.response.status, 200);
  assert.equal(afterStockDrop.data.items.length, 1);
  assert.equal(afterStockDrop.data.items[0].quantity, 2);
  assert.equal(
    afterStockDrop.data.items[0].availability,
    "quantity_exceeds_stock",
  );
  assert.equal(afterStockDrop.data.items[0].availableStock, 1);
  assert.equal(
    store.db.prepare("SELECT quantity FROM cart_items").get().quantity,
    2,
  );

  // Archive product -> GET still does not delete row, marks unavailable
  const archived = structuredClone((await store.product(product.id)));
  archived.status = "archived";
  (await store.saveProduct(archived, archived.id));

  const afterArchive = await shopper.call("/api/cart");
  assert.equal(afterArchive.data.items.length, 1);
  assert.equal(afterArchive.data.items[0].availability, "unavailable");
  assert.equal(
    store.db.prepare("SELECT count(*) n FROM cart_items").get().n,
    1,
  );
});

test("failed first POST /api/cart/items rolls back atomically without creating guest_session or cookie", async (t) => {
  const { client, store, product } = await fixture(t);
  const shopper = client();

  const tooMany = await shopper.call("/api/cart/items", "POST", {
    variantId: product.variants[0].id,
    quantity: 99,
    expectedVersion: 0,
  });
  assert.equal(tooMany.response.status, 409);
  assert.equal(tooMany.response.headers.get("set-cookie"), null);
  assert.equal(
    store.db.prepare("SELECT count(*) n FROM guest_sessions").get().n,
    0,
  );

  const unknown = await shopper.call("/api/cart/items", "POST", {
    variantId: "missing-variant",
    quantity: 1,
    expectedVersion: 0,
  });
  assert.equal(unknown.response.status, 409);
  assert.equal(unknown.response.headers.get("set-cookie"), null);
  assert.equal(
    store.db.prepare("SELECT count(*) n FROM guest_sessions").get().n,
    0,
  );
});

test("two-step idempotent legacy import handles response loss, version bump, parallel retries, fake prices and persistent warnings", async (t) => {
  const { client, store, product } = await fixture(t);
  const shopper = client();
  const otherShopper = client();
  const importKey = randomUUID();

  // Without guest session, import must be rejected (401) and mint no cookie
  const noSession = await shopper.call(
    "/api/cart/import",
    "POST",
    {
      expectedVersion: 0,
      items: [
        {
          productId: product.id,
          variantId: product.variants[0].id,
          selectedColor: "Krem",
          quantity: 1,
        },
      ],
    },
    { "Idempotency-Key": importKey },
  );
  assert.equal(noSession.response.status, 401);
  assert.equal(noSession.data.code, "GUEST_SESSION_REQUIRED");
  assert.equal(noSession.response.headers.get("set-cookie"), null);

  // Step 1: establish guest session explicitly
  const sessionResp = await shopper.call("/api/guest/session", "POST", {});
  assert.equal(sessionResp.response.status, 201);
  assert.match(sessionResp.response.headers.get("set-cookie"), /HttpOnly/);
  assert.match(
    sessionResp.response.headers.get("set-cookie"),
    /SameSite=Strict/,
  );
  assert.equal(sessionResp.data.version, 1);

  const legacyItems = [
    {
      productId: product.id,
      variantId: product.variants[0].id,
      selectedColor: "Krem",
      quantity: 2,
      priceInKurus: 1, // spoofed price must be ignored
    },
    {
      productId: "deleted-product",
      variantId: "deleted-variant",
      selectedColor: "Eski Renk",
      quantity: 1,
    },
  ];

  // Step 2: parallel retries with same Idempotency-Key never double-add
  const [r1, r2] = await Promise.all([
    shopper.call(
      "/api/cart/import",
      "POST",
      { expectedVersion: 1, items: legacyItems },
      { "Idempotency-Key": importKey },
    ),
    shopper.call(
      "/api/cart/import",
      "POST",
      { expectedVersion: 1, items: legacyItems },
      { "Idempotency-Key": importKey },
    ),
  ]);
  assert.equal(r1.response.status, 200);
  assert.equal(r2.response.status, 200);
  assert.equal(r1.data.cart.items.length, 1);
  assert.equal(r1.data.cart.items[0].quantity, 2);
  assert.equal(
    r1.data.cart.items[0].product.priceInKurus,
    product.priceInKurus,
  );
  assert.equal(r1.data.warnings.length, 1);

  // Simulate response loss after commit: client reloads GET /api/cart (now version=2)
  // and retries with expectedVersion=2 and the SAME importKey + items -> must replay 200, no double-add
  const retryAfterReload = await shopper.call(
    "/api/cart/import",
    "POST",
    { expectedVersion: r1.data.cart.version, items: legacyItems },
    { "Idempotency-Key": importKey },
  );
  assert.equal(retryAfterReload.response.status, 200);
  assert.equal(retryAfterReload.data.cart.items[0].quantity, 2);

  // Warnings persist across GET /api/cart (page reload) until dismissed
  const reloaded = await shopper.call("/api/cart");
  assert.equal(reloaded.data.importWarnings.length, 1);
  assert.equal(reloaded.data.importWarnings[0].reason, "unavailable");

  // Another session reusing the same importKey gets 409
  await otherShopper.call("/api/guest/session", "POST", {});
  const hijacked = await otherShopper.call(
    "/api/cart/import",
    "POST",
    { expectedVersion: 1, items: legacyItems },
    { "Idempotency-Key": importKey },
  );
  assert.equal(hijacked.response.status, 409);
  assert.equal(hijacked.data.code, "IDEMPOTENCY_CONFLICT");

  // Dismiss warnings increments version and clears warnings
  const dismissed = await shopper.call("/api/cart/warnings", "DELETE", {
    expectedVersion: reloaded.data.version,
  });
  assert.equal(dismissed.response.status, 200);
  assert.deepEqual(dismissed.data.importWarnings, []);
  assert.equal(dismissed.data.version, reloaded.data.version + 1);
});

test("expectedVersion conflict protection, total/price confirmation and idempotency replay preserving new cart", async (t) => {
  const { client, store, product } = await fixture(t);
  const shopper = client();

  const added = await shopper.call("/api/cart/items", "POST", {
    variantId: product.variants[0].id,
    quantity: 1,
    expectedVersion: 0,
  });
  assert.equal(added.response.status, 200);

  // Stale expectedVersion on PATCH and DELETE returns 409 CART_CONFLICT with fresh cart
  const stalePatch = await shopper.call(
    `/api/cart/items/${product.variants[0].id}`,
    "PATCH",
    { quantity: 2, expectedVersion: 99 },
  );
  assert.equal(stalePatch.response.status, 409);
  assert.equal(stalePatch.data.code, "CART_CONFLICT");
  assert.equal(stalePatch.data.details.cart.version, added.data.version);

  // Tampered expectedTotals (always mismatched regardless of free shipping) returns 409 TOTAL_CHANGED and preserves server cart
  const badTotalOrder = await shopper.call(
    "/api/orders",
    "POST",
    orderBodyFromCart(added.data, {
      expectedTotals: {
        subtotalInKurus: added.data.subtotalInKurus,
        shippingInKurus: added.data.shippingInKurus + 100,
        totalInKurus: added.data.totalInKurus + 100,
      },
    }),
    { "Idempotency-Key": randomUUID() },
  );
  assert.equal(badTotalOrder.response.status, 409);
  assert.equal(badTotalOrder.data.code, "TOTAL_CHANGED");
  assert.equal((await shopper.call("/api/cart")).data.items.length, 1);

  // Place valid order -> clears server cart in same transaction
  const orderKey = randomUUID();
  const orderBody = orderBodyFromCart(added.data);
  const created = await shopper.call("/api/orders", "POST", orderBody, {
    "Idempotency-Key": orderKey,
  });
  assert.equal(created.response.status, 201);
  const afterOrderCart = await shopper.call("/api/cart");
  assert.deepEqual(afterOrderCart.data.items, []);
  assert.equal(afterOrderCart.data.version, added.data.version + 1);

  // Add a NEW item to the cart, then replay the OLD order with the OLD Idempotency-Key
  const addedAfter = await shopper.call("/api/cart/items", "POST", {
    variantId: product.variants[0].id,
    quantity: 1,
    expectedVersion: afterOrderCart.data.version,
  });
  assert.equal(addedAfter.response.status, 200);

  const replay = await shopper.call("/api/orders", "POST", orderBody, {
    "Idempotency-Key": orderKey,
  });
  assert.equal(replay.response.status, 201);
  assert.equal(replay.data.orderId, created.data.orderId);

  // New cart item MUST still be intact!
  const stillThere = await shopper.call("/api/cart");
  assert.equal(stillThere.data.items.length, 1);
  assert.equal(stillThere.data.items[0].quantity, 1);
});

test("cart isolation, CSRF rejection, atomic logout with concurrent request and expired session cleanup", async (t) => {
  const { client, store, product } = await fixture(t);
  const alice = client();
  const bob = client();

  // CSRF checks on new cart endpoints
  assert.equal(
    (
      await alice.call(
        "/api/cart/items",
        "POST",
        { variantId: product.variants[0].id, quantity: 1, expectedVersion: 0 },
        { Origin: "https://evil.example" },
      )
    ).response.status,
    403,
  );
  assert.equal(
    (
      await alice.call(
        "/api/guest/session",
        "POST",
        {},
        { "Sec-Fetch-Site": "cross-site" },
      )
    ).response.status,
    403,
  );

  // Alice adds an item and places an order, then adds another item
  const { body: firstOrderBody } = await prepareCartOrder(alice, product);
  const firstOrder = await alice.call("/api/orders", "POST", firstOrderBody, {
    "Idempotency-Key": randomUUID(),
  });
  assert.equal(firstOrder.response.status, 201);

  const currentAlice = await alice.call("/api/cart");
  const added = await alice.call("/api/cart/items", "POST", {
    variantId: product.variants[0].id,
    quantity: 1,
    expectedVersion: currentAlice.data.version,
  });
  assert.equal(added.response.status, 200);

  // Bob cannot see or mutate Alice's cart
  assert.deepEqual((await bob.call("/api/cart")).data.items, []);
  assert.equal(
    (
      await bob.call(`/api/cart/items/${product.variants[0].id}`, "DELETE", {
        expectedVersion: added.data.version,
      })
    ).response.status,
    409,
  );

  // Concurrent logout + cart mutation with Alice's old cookie
  const oldCookie = alice.jar.get("ticket_guest");
  const [logoutRes] = await Promise.all([
    alice.call("/api/guest/logout", "POST", {}),
    alice.call(
      `/api/cart/items/${product.variants[0].id}`,
      "PATCH",
      { quantity: 2, expectedVersion: added.data.version },
      { Cookie: `ticket_guest=${oldCookie}` },
    ),
  ]);
  assert.equal(logoutRes.response.status, 200);

  // After logout: old cookie sees empty cart (no session), cannot PATCH/order,
  // cart tables are purged, while order record itself is preserved
  const afterLogoutGet = await alice.call("/api/cart", "GET", undefined, {
    Cookie: `ticket_guest=${oldCookie}`,
  });
  assert.equal(afterLogoutGet.data.hasSession, false);
  assert.deepEqual(afterLogoutGet.data.items, []);

  const afterLogoutPatch = await alice.call(
    `/api/cart/items/${product.variants[0].id}`,
    "PATCH",
    { quantity: 2, expectedVersion: 1 },
    { Cookie: `ticket_guest=${oldCookie}` },
  );
  assert.equal(afterLogoutPatch.response.status, 409);

  const afterLogoutOrder = await alice.call(
    "/api/orders",
    "POST",
    firstOrderBody,
    {
      "Idempotency-Key": randomUUID(),
      Cookie: `ticket_guest=${oldCookie}`,
    },
  );
  assert.equal(afterLogoutOrder.response.status, 400);
  assert.equal(afterLogoutOrder.data.code, "EMPTY_CART");
  assert.equal((await store.orders()).length, 1);

  // Expired session cleanup preserves order-owning sessions while purging their carts
  const expiredHash = hash("expired-without-orders");
  store.db
    .prepare("INSERT INTO guest_sessions (guest_hash, expires_at) VALUES (?, 1)")
    .run(expiredHash);
  store.db
    .prepare(
      "INSERT INTO guest_carts (guest_hash, version, import_warnings_json, updated_at) VALUES (?, 1, '[]', ?)",
    )
    .run(expiredHash, new Date().toISOString());

  await bob.call("/api/guest/session", "POST", {});
  assert.equal(
    store.db
      .prepare("SELECT guest_hash FROM guest_sessions WHERE guest_hash=?")
      .get(expiredHash),
    undefined,
  );
  assert.equal(
    store.db
      .prepare("SELECT guest_hash FROM guest_carts WHERE guest_hash=?")
      .get(expiredHash),
    undefined,
  );
  // Alice's order-owning session row remains for FK integrity with order_owners
  assert.ok(
    store.db
      .prepare("SELECT guest_hash FROM guest_sessions WHERE guest_hash=?")
      .get(hash(oldCookie)),
  );
});

test("schema migration v2 -> v3, v3 reopen, future version rejection, and backup/restore integrity", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "ticket-migration-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));

  const dbPath = join(dir, "cozi-home.sqlite");
  // Create a v2-like database first
  const initial = (await Store.open(dbPath));
  const product = (await initial.products()).find((p) => p.variants[0].stockQuantity > 0);
  initial.db.exec("DROP TABLE cart_imports; DROP TABLE cart_items; DROP TABLE guest_carts;");
  initial.db.exec("PRAGMA user_version = 2");
  initial.close();

  // Reopen -> migrates cleanly from v2 to v3
  const migrated = (await Store.open(dbPath));
  assert.equal(
    migrated.db.prepare("PRAGMA user_version").get().user_version,
    SCHEMA_VERSION,
  );
  const sessionHash = hash("migration-session");
  (await migrated.createGuestSession(sessionHash, Date.now() + 3600000));
  (await migrated.addCartItem(sessionHash, {
    variantId: product.variants[0].id,
    quantity: 1,
    expectedVersion: 1,
  }));
  migrated.close();

  // Reopen v3 -> idempotent, preserves cart and version
  const reopened = (await Store.open(dbPath));
  assert.equal(
    reopened.db.prepare("PRAGMA user_version").get().user_version,
    SCHEMA_VERSION,
  );
  assert.equal((await reopened.cart(sessionHash)).items.length, 1);

  // Backup and restore into a separate directory
  const backupDir = join(dir, "backup");
  const restoredDir = join(dir, "restored");
  mkdirSync(join(backupDir, "uploads"), { recursive: true });
  writeFileSync(
    join(backupDir, "uploads", `${randomUUID()}.png`),
    Buffer.from("png"),
  );
  await backup(reopened.db, join(backupDir, "cozi-home.sqlite"));
  writeFileSync(
    join(backupDir, "manifest.json"),
    JSON.stringify({
      completed: true,
      database: "cozi-home.sqlite",
      imageCount: 1,
    }),
  );
  reopened.close();

  restoreBackup(backupDir, restoredDir);
  const restored = (await Store.open(join(restoredDir, "cozi-home.sqlite"), { seed: false }));
  assert.equal((await restored.cart(sessionHash)).items.length, 1);
  restored.close();

  // Future schema version (> SCHEMA_VERSION) must be safely rejected
  const raw = new DatabaseSync(dbPath);
  raw.exec("PRAGMA user_version = 99");
  raw.close();
  await assert.rejects(() => Store.open(dbPath), /Unsupported database schema version 99/);
});
