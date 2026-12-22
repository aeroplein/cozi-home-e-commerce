import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes, randomUUID, scryptSync } from "node:crypto";
import { mkdirSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { backup } from "node:sqlite";
import {
  fixture,
  authenticate,
  customer,
  prepareCartOrder,
} from "./test-support.mjs";
import { hash } from "./store.mjs";
import { totpCode } from "./security.mjs";
import { restoreBackup } from "./restore.mjs";

const count = (store, table) => {
  // Table names come only from this test's fixed allowlist.
  assert.ok(
    [
      "orders",
      "order_items",
      "order_owners",
      "payment_attempts",
      "stock_movements",
      "audit_events",
      "uploads",
      "admins",
      "admin_security",
    ].includes(table),
  );
  return store.db.prepare(`SELECT count(*) n FROM ${table}`).get().n;
};
const businessCounts = (store) =>
  Object.fromEntries(
    [
      "orders",
      "order_items",
      "order_owners",
      "payment_attempts",
      "stock_movements",
    ].map((table) => [table, count(store, table)]),
  );
const order = (client, body, key = randomUUID()) =>
  client.call("/api/orders", "POST", body, { "Idempotency-Key": key });

test("TC-ORD-010 quantity boundaries reject invalid values without changing business data", async (t) => {
  const { store, client, product } = await fixture(t);
  const shopper = client(),
    before = businessCounts(store),
    original = (await store.product(product.id));
  for (const [label, quantity] of [
    ["zero", 0],
    ["negative", -1],
    ["fraction", 1.5],
    ["above maximum", 100],
    ["numeric string", "1"],
    ["null", null],
  ]) {
    await t.test(label, async () => {
      const response = await shopper.call("/api/cart/items", "POST", {
        variantId: product.variants[0].id,
        quantity,
        expectedVersion: 0,
      });
      assert.equal(response.response.status, 400);
      assert.equal(response.data.code, "VALIDATION_ERROR");
      assert.deepEqual(businessCounts(store), before);
      assert.deepEqual((await store.product(product.id)), original);
    });
  }
});

test("TC-ORD-011 an unknown or archived variant cannot be added or purchased", async (t) => {
  const { store, client, product } = await fixture(t);
  const before = businessCounts(store);
  const response = await client().call("/api/cart/items", "POST", {
    variantId: "non-existent-variant-id",
    quantity: 1,
    expectedVersion: 0,
  });
  assert.equal(response.response.status, 409);
  assert.equal(response.data.code, "PRODUCT_UNAVAILABLE");
  assert.deepEqual(businessCounts(store), before);
  // Legacy items payload on POST /api/orders is also rejected
  const legacy = await order(client(), {
    customer,
    items: [
      {
        productId: product.id,
        variantId: product.variants[0].id,
        quantity: 1,
        expectedUnitPriceInKurus: product.priceInKurus,
      },
    ],
  });
  assert.equal(legacy.response.status, 400);
  assert.deepEqual(businessCounts(store), before);
});

test("TC-ORD-012 a failure after stock writes rolls back the whole order and allows a safe retry", async (t) => {
  const { store, client, product } = await fixture(t);
  const shopper = client(),
    key = randomUUID(),
    before = businessCounts(store),
    original = (await store.product(product.id));
  const { body: orderBody } = await prepareCartOrder(shopper, product);
  // Fault injection is limited to this fixture's disposable database.
  store.db.exec(
    "CREATE TRIGGER qa_payment_failure BEFORE INSERT ON payment_attempts BEGIN SELECT RAISE(ABORT, 'injected test failure'); END",
  );
  const rejected = await order(shopper, orderBody, key);
  assert.equal(rejected.response.status, 500);
  assert.equal(rejected.data.code, "SERVER_ERROR");
  assert.ok(!JSON.stringify(rejected.data).includes("injected"));
  assert.deepEqual(businessCounts(store), before);
  assert.deepEqual((await store.product(product.id)), original);
  assert.equal(store.db.isTransaction, false);
  store.db.exec("DROP TRIGGER qa_payment_failure");
  assert.equal((await order(shopper, orderBody, key)).response.status, 201);
  assert.equal(count(store, "orders"), before.orders + 1);
  assert.equal(count(store, "payment_attempts"), before.payment_attempts + 1);
  assert.equal(
    (await store.product(product.id)).variants[0].stockQuantity,
    original.variants[0].stockQuantity - 1,
  );
});

test("TC-ORD-013 concurrent retries with one guest session and key create one order", async (t) => {
  const { store, client, product } = await fixture(t);
  const shopper = client();
  const { body: orderBody } = await prepareCartOrder(shopper, product);
  const before = (await store.product(product.id)).variants[0].stockQuantity,
    key = randomUUID();
  const results = await Promise.all([
    order(shopper, orderBody, key),
    order(shopper, orderBody, key),
  ]);
  assert.deepEqual(
    results.map((r) => r.response.status),
    [201, 201],
  );
  assert.equal(results[0].data.orderId, results[1].data.orderId);
  assert.equal(count(store, "orders"), 1);
  assert.equal(count(store, "payment_attempts"), 1);
  assert.equal((await store.product(product.id)).variants[0].stockQuantity, before - 1);
  const conflict = await order(
    shopper,
    { ...orderBody, customer: { ...customer, fullName: "Different Name" } },
    key,
  );
  assert.equal(conflict.response.status, 409);
  assert.equal(conflict.data.code, "IDEMPOTENCY_CONFLICT");
});

test("TC-ORD-014 replaying a cancelled order after repricing never resells or changes the old total", async (t) => {
  const { store, client, product } = await fixture(t);
  const shopper = client(),
    owner = client();
  await authenticate(owner);
  const key = randomUUID(),
    originalStock = (await store.product(product.id)).variants[0].stockQuantity;
  const { body: orderBody } = await prepareCartOrder(shopper, product);
  const first = await order(shopper, orderBody, key),
    id = first.data.orderId;
  assert.equal(first.response.status, 201);
  assert.equal(
    (
      await owner.call(`/api/admin/orders/${id}/status`, "PATCH", {
        status: "cancelled",
      })
    ).response.status,
    200,
  );
  const updated = (await store.product(product.id));
  (await store.saveProduct(
    { ...updated, priceInKurus: updated.priceInKurus + 10000 },
    updated.id,
  ));
  const replay = await order(shopper, orderBody, key);
  assert.equal(replay.response.status, 201);
  assert.equal(replay.data.status, "cancelled");
  assert.equal(replay.data.orderId, id);
  assert.equal(replay.data.totalInKurus, first.data.totalInKurus);
  assert.deepEqual(replay.data.items, first.data.items);
  assert.equal(count(store, "orders"), 1);
  assert.equal(count(store, "payment_attempts"), 1);
  assert.equal(
    store.db.prepare("SELECT status FROM payment_attempts").get().status,
    "cancelled_simulated",
  );
  assert.equal(
    (await store.product(product.id)).variants[0].stockQuantity,
    originalStock,
  );
});

test("TC-ORD-015 illegal order transitions preserve status stock payment and audit", async (t) => {
  const { store, client, product } = await fixture(t);
  const owner = client(),
    shopper = client();
  await authenticate(owner);
  for (const [from, to] of [
    ["preparing", "delivered"],
    ["preparing", "unknown"],
    ["shipped", "preparing"],
    ["shipped", "cancelled"],
    ["delivered", "cancelled"],
    ["cancelled", "shipped"],
  ]) {
    await t.test(`${from} -> ${to}`, async () => {
      const { body: orderBody } = await prepareCartOrder(shopper, product);
      const created = await order(shopper, orderBody);
      assert.equal(created.response.status, 201);
      const id = created.data.orderId;
      const update = (status) =>
        owner.call(`/api/admin/orders/${id}/status`, "PATCH", { status });
      for (const state of from === "delivered"
        ? ["shipped", "delivered"]
        : from === "preparing"
          ? []
          : [from])
        assert.equal((await update(state)).response.status, 200);
      const receipt = (await store.order(id)),
        before = businessCounts(store),
        audit = count(store, "audit_events"),
        snapshot = (await store.product(product.id));
      const payment = store.db
        .prepare("SELECT * FROM payment_attempts WHERE order_id=?")
        .get(id);
      const response = await update(to);
      assert.equal(response.response.status, 400);
      assert.deepEqual((await store.order(id)), receipt);
      assert.deepEqual((await store.product(product.id)), snapshot);
      assert.deepEqual(
        store.db
          .prepare("SELECT * FROM payment_attempts WHERE order_id=?")
          .get(id),
        payment,
      );
      assert.deepEqual(businessCounts(store), before);
      assert.equal(count(store, "audit_events"), audit);
    });
  }
});

test("TC-SEC-010 SQL-like input cannot bypass login or reveal another receipt", async (t) => {
  const { store, client, product } = await fixture(t);
  await authenticate(client());
  const attacker = client();
  const login = await attacker.call("/api/admin/login", "POST", {
    email: "' OR 1=1--@example.test",
    password: "not-the-password",
  });
  assert.equal(login.response.status, 401);
  assert.equal(login.data.code, "INVALID_CREDENTIALS");
  const buyer = client();
  const { body: orderBody } = await prepareCartOrder(buyer, product);
  const created = await order(buyer, orderBody);
  assert.equal(created.response.status, 201);
  const response = await attacker.call(
    `/api/orders/${encodeURIComponent("' OR 1=1--")}`,
  );
  assert.equal(response.response.status, 404);
  assert.equal(response.data.customer, undefined);
  assert.equal(count(store, "admins"), 1);
});

test("TC-SEC-011 extra customer privileges and sensitive fields are never persisted", async (t) => {
  const { store, client, product } = await fixture(t);
  const buyer = client();
  const { body: orderBody } = await prepareCartOrder(buyer, product);
  const extra = JSON.parse('{"__proto__":{"qaPolluted":true}}');
  const response = await order(buyer, {
    ...orderBody,
    ...extra,
    role: "owner",
    isAdmin: true,
    customer: {
      ...customer,
      ...extra,
      role: "owner",
      cardNumber: "synthetic-secret-marker",
      cvv: "synthetic-secret-marker",
    },
  });
  assert.equal(response.response.status, 201);
  const saved = JSON.parse(
    store.db.prepare("SELECT customer_json FROM orders").get().customer_json,
  );
  assert.deepEqual(saved, customer);
  assert.deepEqual(response.data.customer, customer);
  assert.equal(Object.prototype.qaPolluted, undefined);
  assert.ok(!JSON.stringify(response.data).includes("synthetic-secret-marker"));
  assert.equal(count(store, "admins"), 0);
});

test("TC-AUTH-010 simultaneous bootstrap requests create exactly one administrator", async (t) => {
  const { store, client } = await fixture(t);
  const attempts = await Promise.all(
    ["first", "second"].map((name) =>
      client().call("/api/admin/setup", "POST", {
        token: "security-test-bootstrap",
        email: `${name}@example.test`,
        password: "a-unique-test-password",
      }),
    ),
  );
  assert.deepEqual(attempts.map((r) => r.response.status).sort(), [201, 409]);
  assert.equal(
    attempts.find((r) => r.response.status === 409).data.code,
    "ALREADY_CONFIGURED",
  );
  assert.equal(count(store, "admins"), 1);
  assert.equal(count(store, "admin_security"), 1);
  assert.equal(
    store.db
      .prepare("SELECT count(*) n FROM audit_events WHERE action='admin.setup'")
      .get().n,
    1,
  );
  assert.equal(
    attempts.find((r) => r.response.status === 201).data.admin.mfaVerified,
    0,
  );
});

test("TC-AUTH-011 legacy scrypt upgrades only after a valid password and still requires MFA", async (t) => {
  const { store, client } = await fixture(t);
  const owner = client(),
    { adminId } = await authenticate(owner);
  await owner.call("/api/admin/logout", "POST", {});
  const salt = randomBytes(16).toString("hex"),
    legacy = `${salt}:${scryptSync("a-unique-test-password", salt, 64).toString("hex")}`;
  store.db
    .prepare("UPDATE admins SET password_hash=? WHERE id=?")
    .run(legacy, adminId);
  const body = { email: "owner@example.test", password: "wrong" };
  assert.equal(
    (await owner.call("/api/admin/login", "POST", body)).response.status,
    401,
  );
  assert.equal(
    store.db.prepare("SELECT password_hash FROM admins WHERE id=?").get(adminId)
      .password_hash,
    legacy,
  );
  const login = await owner.call("/api/admin/login", "POST", {
    ...body,
    password: "a-unique-test-password",
  });
  assert.equal(login.response.status, 200);
  assert.match(
    store.db.prepare("SELECT password_hash FROM admins WHERE id=?").get(adminId)
      .password_hash,
    /^argon2id:v1:/,
  );
  assert.equal(login.data.admin.mfaVerified, 0);
  assert.equal((await owner.call("/api/admin/products")).response.status, 403);
});

test("TC-AUTH-012 two simultaneous MFA challenges cannot accept the same code twice", async (t) => {
  const { store, client } = await fixture(t);
  const original = client(),
    { secret, step } = await authenticate(original);
  await original.call("/api/admin/logout", "POST", {});
  const challengers = [client(), client()];
  await Promise.all(
    challengers.map((c) =>
      c.call("/api/admin/login", "POST", {
        email: "owner@example.test",
        password: "a-unique-test-password",
      }),
    ),
  );
  const results = await Promise.all(
    challengers.map((c) =>
      c.call("/api/admin/mfa/verify", "POST", {
        code: totpCode(secret, step + 1),
      }),
    ),
  );
  assert.deepEqual(results.map((r) => r.response.status).sort(), [200, 401]);
  assert.equal(
    store.db
      .prepare("SELECT count(*) n FROM session_security WHERE verified=1")
      .get().n,
    1,
  );
  assert.equal(
    store.db
      .prepare("SELECT count(*) n FROM audit_events WHERE action='admin.login'")
      .get().n,
    1,
  );
});

test("TC-AUTH-013 an expired verified cookie cannot read or mutate administration", async (t) => {
  const { store, client } = await fixture(t);
  const owner = client();
  await authenticate(owner);
  store.db
    .prepare("UPDATE admin_sessions SET expires_at=0 WHERE token_hash=?")
    .run(hash(owner.jar.get("ticket_admin")));
  assert.equal((await owner.call("/api/admin/products")).response.status, 401);
  assert.equal(
    (await owner.call("/api/admin/products", "POST", {})).response.status,
    401,
  );
  assert.equal((await owner.call("/api/admin/audit")).response.status, 401);
  assert.equal((await owner.call("/api/admin/session")).data.admin, null);
});

test("TC-UPL-010 MIME size and authentication failures leave no upload records or files", async (t) => {
  const { directory, store, client, base } = await fixture(t);
  const owner = client();
  await authenticate(owner);
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aNb0AAAAASUVORK5CYII=",
    "base64",
  );
  const before = readdirSync(join(directory, "uploads")).sort();
  const cookie = [...owner.jar].map(([k, v]) => `${k}=${v}`).join("; ");
  for (const row of [
    { name: "MIME mismatch", mime: "image/jpeg", bytes: png, status: 400 },
    {
      name: "invalid signature",
      mime: "image/png",
      bytes: Buffer.from("invalid-image-bytes"),
      status: 400,
    },
    {
      name: "SVG",
      mime: "image/svg+xml",
      bytes: Buffer.from("<svg></svg>"),
      status: 400,
    },
    {
      name: "over 5 MiB",
      mime: "image/png",
      bytes: Buffer.alloc(5 * 1024 * 1024 + 1),
      status: 413,
    },
    {
      name: "anonymous upload",
      mime: "image/png",
      bytes: png,
      status: 401,
      anonymous: true,
    },
  ]) {
    await t.test(row.name, async () => {
      const response = await fetch(base + "/api/admin/uploads", {
        method: "POST",
        headers: {
          "Content-Type": row.mime,
          ...(!row.anonymous ? { Cookie: cookie } : {}),
        },
        body: row.bytes,
      });
      assert.equal(response.status, row.status);
      assert.equal(count(store, "uploads"), 0);
      assert.deepEqual(readdirSync(join(directory, "uploads")).sort(), before);
    });
  }
});

test("TC-AUD-010 a failed audit insert rolls back an otherwise valid product edit", async (t) => {
  const { store, client, product } = await fixture(t);
  const owner = client();
  await authenticate(owner);
  const before = (await store.product(product.id)),
    audit = count(store, "audit_events"),
    stock = count(store, "stock_movements");
  store.db.exec(
    "CREATE TRIGGER qa_audit_failure BEFORE INSERT ON audit_events WHEN NEW.action='product.update' BEGIN SELECT RAISE(ABORT, 'injected audit failure'); END",
  );
  const payload = { ...before, priceInKurus: before.priceInKurus + 100 };
  const rejected = await owner.call(
    `/api/admin/products/${product.id}`,
    "PUT",
    payload,
  );
  assert.equal(rejected.response.status, 500);
  assert.equal(rejected.data.code, "SERVER_ERROR");
  assert.deepEqual((await store.product(product.id)), before);
  assert.equal(count(store, "audit_events"), audit);
  assert.equal(count(store, "stock_movements"), stock);
  store.db.exec("DROP TRIGGER qa_audit_failure");
  assert.equal(
    (await owner.call(`/api/admin/products/${product.id}`, "PUT", payload))
      .response.status,
    200,
  );
  assert.equal((await store.product(product.id)).priceInKurus, payload.priceInKurus);
  assert.equal(count(store, "audit_events"), audit + 1);
});

test("TC-OPS-010 incomplete or corrupted backups cannot create a restore target", async (t) => {
  const { directory, store } = await fixture(t);
  const source = join(directory, "backup"),
    target = join(directory, "restore-target");
  mkdirSync(join(source, "uploads"), { recursive: true });
  const filename = join(source, "cozi-home.sqlite");
  await backup(store.db, filename);
  const manifest = join(source, "manifest.json");
  for (const data of [
    { completed: false, database: "cozi-home.sqlite", imageCount: 0 },
    { completed: true, database: "cozi-home.sqlite", imageCount: 1 },
  ]) {
    writeFileSync(manifest, JSON.stringify(data));
    assert.throws(() => restoreBackup(source, target));
    assert.equal(existsSync(target), false);
  }
  writeFileSync(
    manifest,
    JSON.stringify({
      completed: true,
      database: "cozi-home.sqlite",
      imageCount: 0,
    }),
  );
  writeFileSync(filename, "not a SQLite database");
  assert.throws(() => restoreBackup(source, target));
  assert.equal(existsSync(target), false);
  assert.ok((await store.products()).length > 0);
});
