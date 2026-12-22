import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  rmSync,
  readFileSync,
  mkdirSync,
  writeFileSync,
  readdirSync,
} from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { join, resolve, sep } from "node:path";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { Store, hash } from "./store.mjs";
import { createApp } from "./app.mjs";
import { migrateCozi } from "./migrate-cozi.mjs";
import { validateProduct } from "./validation.mjs";
import { shippingForSubtotal } from "../shared/shipping.mjs";
import { totpCode } from "./security.mjs";
import { restoreBackup } from "./restore.mjs";

const seed = JSON.parse(
  readFileSync(new URL("./seed/catalog.json", import.meta.url), "utf8"),
);
const customer = {
  fullName: "Demo Customer",
  email: "demo@example.com",
  phone: "05321234567",
  address: "Example Street No 10",
  city: "İstanbul",
  district: "Şişli",
  postalCode: "34365",
  paymentMethod: "card_demo",
  orderNotes: "",
};
const newProduct = () => ({
  ...structuredClone(seed.products[0]),
  id: undefined,
  slug: `test-${randomUUID()}`,
  status: "draft",
  variants: [
    {
      ...structuredClone(seed.products[0].variants[0]),
      id: undefined,
      sku: `TEST-${randomUUID()}`,
      stockQuantity: 2,
    },
  ],
});

test("Cozi migration archives old examples once and preserves custom products", async () => {
  const store = (await Store.open(":memory:"));
  try {
    const custom = (await store.saveProduct(newProduct()));
    const legacy = (await store.writeProduct(
      validateProduct(
        { ...newProduct(), status: "active" },
        (await store.categories()).map((c) => c.id),
      ),
      "tk-01",
    ));
    const guest = hash("cozi-migration-guest");
    (await store.createGuestSession(guest, Date.now() + 3600000));
    const cart = (await store.addCartItem(guest, {
      variantId: legacy.variants[0].id,
      quantity: 1,
      expectedVersion: 1,
    }));
    const receipt = (await store.createOrder(
      {
        customer,
        cartVersion: cart.version,
        expectedPrices: { [legacy.variants[0].id]: legacy.priceInKurus },
        expectedTotals: {
          subtotalInKurus: cart.subtotalInKurus,
          shippingInKurus: cart.shippingInKurus,
          totalInKurus: cart.totalInKurus,
        },
      },
      randomUUID(),
      guest,
    ));
    assert.equal((await migrateCozi(store)).migrated, true);
    assert.equal((await store.product("tk-01")).status, "archived");
    assert.equal((await store.product(custom.id)).status, "draft");
    assert.deepEqual((await store.order(receipt.orderId)), receipt);
    assert.equal((await store.product("tk-01")).variants[0].stockQuantity, 1);
    assert.equal((await store.catalog()).products.length, seed.products.length);
    const count = (await store.products()).length;
    assert.deepEqual((await migrateCozi(store)), { migrated: false });
    assert.equal((await store.products()).length, count);
  } finally {
    store.close();
  }
});
function cleanup(directory) {
  const root = resolve(tmpdir()),
    target = resolve(directory);
  if (
    !target.startsWith(root + sep) ||
    !target.split(sep).pop().startsWith("ticket-test-")
  )
    throw Error("Unsafe test cleanup path");
  rmSync(target, { recursive: true, force: true });
}

test("commerce API: authenticated product entry, persistence and orders", async (t) => {
  const directory = mkdtempSync(join(tmpdir(), "ticket-test-"));
  const filename = join(directory, "cozi-home.sqlite");
  const store = (await Store.open(filename));
  const { app } = (await createApp({
    dataDirectory: directory,
    store,
    setupToken: "test-bootstrap-token",
  }));
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const base = `http://127.0.0.1:${server.address().port}`;
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    store.close();
    cleanup(directory);
  });
  let cookie = "",
    saved,
    order;
  async function api(path, method = "GET", body, headers = {}) {
    const response = await fetch(base + path, {
      method,
      headers: {
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(cookie ? { Cookie: cookie } : {}),
        ...headers,
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    for (const header of response.headers.getSetCookie()) {
      const pair = header.split(";")[0],
        name = pair.split("=")[0];
      cookie = [
        ...cookie
          .split(";")
          .map((v) => v.trim())
          .filter((v) => v && !v.startsWith(name + "=")),
        pair,
      ].join("; ");
    }
    const data = await response.json();
    return { response, data };
  }
  await t.test(
    "seed is imported once and administration requires authentication",
    async () => {
      assert.equal(
        (await api("/api/catalog")).data.products.length,
        seed.products.length,
      );
      assert.equal(
        (await fetch(base + "/storage/admin-setup-token.txt")).status,
        404,
      );
      assert.equal((await fetch(base + "/storage/cozi-home.sqlite")).status, 404);
      assert.equal((await api("/api/admin/products")).response.status, 401);
      assert.equal(
        (await api("/api/admin/products", "POST", newProduct())).response
          .status,
        401,
      );
      assert.equal(
        (
          await api("/api/admin/setup", "POST", {
            token: "wrong",
            email: "admin@example.com",
            password: "long-password-for-tests",
          })
        ).response.status,
        403,
      );
      const setup = await api("/api/admin/setup", "POST", {
        token: "test-bootstrap-token",
        email: "admin@example.com",
        password: "long-password-for-tests",
      });
      assert.equal(setup.response.status, 201);
      cookie = setup.response.headers.get("set-cookie").split(";")[0];
      assert.match(setup.response.headers.get("set-cookie"), /HttpOnly/);
      assert.match(setup.response.headers.get("set-cookie"), /SameSite=Strict/);
      assert.equal(setup.data.admin.mfaVerified, 0);
      assert.equal((await api("/api/admin/products")).response.status, 403);
      assert.equal((await api("/api/admin/orders")).response.status, 403);
      const oldCookie = cookie;
      const enrollment = await api("/api/admin/mfa/enroll", "POST", {});
      assert.equal(enrollment.response.status, 200);
      const secret = enrollment.data.secret;
      assert.match(secret, /^[A-Z2-7]{32}$/);
      assert.equal(
        (await api("/api/admin/mfa/verify", "POST", { code: "invalid" }))
          .response.status,
        401,
      );
      const verified = await api("/api/admin/mfa/verify", "POST", {
        code: totpCode(secret),
      });
      assert.equal(verified.response.status, 200);
      assert.equal(verified.data.admin.mfaVerified, 1);
      assert.notEqual(cookie, oldCookie);
      assert.equal(
        (
          await fetch(base + "/api/admin/products", {
            headers: { Cookie: oldCookie },
          })
        ).status,
        401,
      );
      assert.ok(
        !store.db
          .prepare("SELECT mfa_secret FROM admin_security")
          .get()
          .mfa_secret.includes(secret),
      );
      assert.equal(
        (
          await api("/api/admin/setup", "POST", {
            token: "test-bootstrap-token",
            email: "second@example.com",
            password: "long-password-for-tests",
          })
        ).response.status,
        409,
      );
    },
  );
  await t.test(
    "draft entry, multilingual text, SKU conflicts and publish workflow",
    async () => {
      const created = await api("/api/admin/products", "POST", newProduct());
      assert.equal(created.response.status, 201);
      saved = created.data;
      assert.equal(
        (await api("/api/catalog")).data.products.some(
          (product) => product.id === saved.id,
        ),
        false,
      );
      const duplicate = {
        ...newProduct(),
        variants: [{ ...saved.variants[0], id: undefined }],
      };
      assert.equal(
        (await api("/api/admin/products", "POST", duplicate)).response.status,
        409,
      );
      const published = await api(`/api/admin/products/${saved.id}`, "PUT", {
        ...saved,
        status: "active",
      });
      assert.equal(published.response.status, 200);
      saved = published.data;
      const catalog = (await api("/api/catalog")).data;
      const product = catalog.products.find(
        (product) => product.id === saved.id,
      );
      assert.ok(product);
      assert.equal(catalog.translations[product.name].de, saved.texts.de.name);
      assert.equal(product.colors[0].stockQuantity, 2);
      const stale = await api(`/api/admin/products/${saved.id}`, "PUT", {
        ...saved,
        version: saved.version - 1,
      });
      assert.equal(stale.response.status, 409);
      assert.equal(
        (
          await api("/api/admin/products", "POST", {
            ...newProduct(),
            priceInKurus: -1,
          })
        ).response.status,
        400,
      );
    },
  );
  await t.test(
    "database remains authoritative for price and stock; empty orders are rejected",
    async () => {
      // Legacy items payload is rejected; empty cart cannot order
      const emptyOrder = await api(
        "/api/orders",
        "POST",
        {
          customer,
          cartVersion: 1,
          expectedPrices: { [saved.variants[0].id]: saved.priceInKurus },
          expectedTotals: {
            subtotalInKurus: saved.priceInKurus,
            shippingInKurus: shippingForSubtotal(saved.priceInKurus),
            totalInKurus:
              saved.priceInKurus + shippingForSubtotal(saved.priceInKurus),
          },
        },
        { "Idempotency-Key": randomUUID() },
      );
      assert.equal(emptyOrder.response.status, 400);
      // Invalid cart item additions are rejected by the server
      for (const quantity of [-1, 0, 1.5, 3]) {
        const result = await api("/api/cart/items", "POST", {
          variantId: saved.variants[0].id,
          quantity,
          expectedVersion: 0,
        });
        assert.ok(
          [400, 409].includes(result.response.status),
          JSON.stringify(result.data),
        );
      }
      // Tampered expected price is rejected when ordering from server cart
      const added = await api("/api/cart/items", "POST", {
        variantId: saved.variants[0].id,
        quantity: 1,
        expectedVersion: 0,
      });
      assert.equal(added.response.status, 200);
      const wrongPrice = await api(
        "/api/orders",
        "POST",
        {
          customer,
          cartVersion: added.data.version,
          expectedPrices: { [saved.variants[0].id]: 1 },
          expectedTotals: {
            subtotalInKurus: added.data.subtotalInKurus,
            shippingInKurus: added.data.shippingInKurus,
            totalInKurus: added.data.totalInKurus,
          },
        },
        { "Idempotency-Key": randomUUID() },
      );
      assert.equal(wrongPrice.response.status, 409);
      assert.equal(wrongPrice.data.code, "PRICE_CHANGED");
      // Clean cart back to empty for next subtest
      const cleared = await api("/api/cart", "DELETE", {
        expectedVersion: added.data.version,
      });
      assert.equal(cleared.response.status, 200);
      assert.equal((await store.product(saved.id)).variants[0].stockQuantity, 2);
      assert.equal((await store.orders()).length, 0);
    },
  );
  await t.test(
    "order and stock commit together; retries cannot create duplicate orders",
    async () => {
      const currentCart = await api("/api/cart");
      const added = await api("/api/cart/items", "POST", {
        variantId: saved.variants[0].id,
        quantity: 2,
        expectedVersion: currentCart.data.version,
      });
      assert.equal(added.response.status, 200);
      const key = randomUUID(),
        body = {
          customer,
          cartVersion: added.data.version,
          expectedPrices: { [saved.variants[0].id]: saved.priceInKurus },
          expectedTotals: {
            subtotalInKurus: added.data.subtotalInKurus,
            shippingInKurus: added.data.shippingInKurus,
            totalInKurus: added.data.totalInKurus,
          },
        };
      const created = await api("/api/orders", "POST", body, {
        "Idempotency-Key": key,
      });
      assert.equal(created.response.status, 201);
      order = created.data;
      assert.equal(
        order.totalInKurus,
        saved.priceInKurus * 2 + shippingForSubtotal(saved.priceInKurus * 2),
      );
      assert.equal((await store.product(saved.id)).variants[0].stockQuantity, 0);
      const replay = await api("/api/orders", "POST", body, {
        "Idempotency-Key": key,
      });
      assert.equal(replay.data.orderId, order.orderId);
      assert.equal((await store.orders()).length, 1);
      const different = await api(
        "/api/orders",
        "POST",
        { ...body, customer: { ...customer, fullName: "Another Name" } },
        { "Idempotency-Key": key },
      );
      assert.equal(different.response.status, 409);
      assert.equal(
        store.db.prepare("SELECT count(*) as n FROM payment_attempts").get().n,
        1,
      );
      assert.equal(
        (await fetch(base + `/api/orders/${order.orderId}`)).status,
        404,
      );
      assert.equal(order.accessToken, undefined);
      assert.equal(
        (await api(`/api/orders/${order.orderId}`)).response.status,
        200,
      );
    },
  );
  await t.test(
    "cancellation restores stock once and product edits preserve old receipts",
    async () => {
      const cancelled = await api(
        `/api/admin/orders/${order.orderId}/status`,
        "PATCH",
        { status: "cancelled" },
      );
      assert.equal(cancelled.data.status, "cancelled");
      assert.equal((await store.product(saved.id)).variants[0].stockQuantity, 2);
      assert.equal(
        (
          await api(`/api/admin/orders/${order.orderId}/status`, "PATCH", {
            status: "cancelled",
          })
        ).response.status,
        400,
      );
      const fresh = (await store.product(saved.id)),
        oldName = fresh.texts.tr.name;
      const edited = await api(`/api/admin/products/${saved.id}`, "PUT", {
        ...fresh,
        priceInKurus: fresh.priceInKurus + 1000,
        texts: {
          ...fresh.texts,
          tr: { ...fresh.texts.tr, name: "Updated Product" },
        },
      });
      assert.equal(edited.response.status, 200);
      const receipt = (await store.order(order.orderId));
      assert.equal(
        receipt.translations[receipt.items[0].product.name].tr,
        oldName,
      );
      assert.equal(receipt.items[0].product.priceInKurus, saved.priceInKurus);
      saved = edited.data;
    },
  );
  await t.test(
    "persistent data survives reopening and archived products leave the storefront",
    async () => {
      const reopened = (await Store.open(filename));
      try {
        assert.equal(
          (await reopened.product(saved.id)).texts.tr.name,
          "Updated Product",
        );
        assert.equal((await reopened.orders()).length, 1);
        assert.equal((await reopened.products()).length, seed.products.length + 1);
      } finally {
        reopened.close();
      }
      assert.equal(
        (
          await api(`/api/admin/products/${saved.id}`, "PUT", {
            ...saved,
            status: "archived",
          })
        ).response.status,
        200,
      );
      assert.equal(
        (await api("/api/catalog")).data.products.some(
          (product) => product.id === saved.id,
        ),
        false,
      );
    },
  );
  await t.test(
    "uploads require authentication and reject SVG; origins are checked",
    async () => {
      const rejected = await api("/api/admin/products", "POST", newProduct(), {
        Origin: "https://attacker.invalid",
      });
      assert.equal(rejected.response.status, 403);
      const png = Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aNb0AAAAASUVORK5CYII=",
        "base64",
      );
      const uploaded = await fetch(base + "/api/admin/uploads", {
        method: "POST",
        headers: { Cookie: cookie, "Content-Type": "image/png" },
        body: png,
      });
      assert.equal(uploaded.status, 201);
      const upload = await uploaded.json();
      assert.match(upload.url, /^\/uploads\//);
      assert.equal((await fetch(base + upload.url)).status, 200);
      const svg = await fetch(base + "/api/admin/uploads", {
        method: "POST",
        headers: { Cookie: cookie, "Content-Type": "image/svg+xml" },
        body: "<svg></svg>",
      });
      assert.equal(svg.status, 400);
      const anonymous = await fetch(base + "/api/admin/uploads", {
        method: "POST",
        headers: { "Content-Type": "image/png" },
        body: png,
      });
      assert.equal(anonymous.status, 401);
    },
  );
  await t.test(
    "categories can be entered and edited with three languages",
    async () => {
      const category = {
        id: "qa-category",
        image: "",
        texts: {
          tr: { name: "Yeni Kategori", description: "Açıklama" },
          en: { name: "New Category", description: "Description" },
          de: { name: "Neue Kategorie", description: "Beschreibung" },
        },
      };
      assert.equal(
        (await api("/api/admin/categories", "POST", category)).response.status,
        201,
      );
      const updated = {
        ...category,
        texts: {
          ...category.texts,
          tr: { name: "Güncel Kategori", description: "Açıklama" },
        },
      };
      assert.equal(
        (await api("/api/admin/categories/qa-category", "PUT", updated))
          .response.status,
        200,
      );
      const catalog = (await api("/api/catalog")).data;
      const visible = catalog.categories.find(
        (item) => item.slug === "qa-category",
      );
      assert.equal(catalog.translations[visible.name].tr, "Güncel Kategori");
      assert.equal(visible.count, 0);
    },
  );
  await t.test(
    "logout invalidates the server session and credentials can log in again",
    async () => {
      assert.equal(
        (await api("/api/admin/logout", "POST", {})).response.status,
        200,
      );
      assert.equal((await api("/api/admin/products")).response.status, 401);
      const invalid = await api("/api/admin/login", "POST", {
        email: "admin@example.com",
        password: "wrong",
      });
      assert.equal(invalid.response.status, 401);
      const login = await api("/api/admin/login", "POST", {
        email: "admin@example.com",
        password: "long-password-for-tests",
      });
      assert.equal(login.response.status, 200);
    },
  );
});

test("stock cannot be oversold and partial multi-item orders roll back", async () => {
  const store = (await Store.open(":memory:"));
  try {
    const products = (await store
      .products())
      .filter((product) =>
        product.variants.some((variant) => variant.stockQuantity > 0),
      );
    const a = products[0],
      b = products[1];
    a.variants[0].stockQuantity = 1;
    const first = (await store.saveProduct(a, a.id));
    const guest1 = hash("oversell-guest-1");
    const guest2 = hash("oversell-guest-2");
    (await store.createGuestSession(guest1, Date.now() + 3600000));
    (await store.createGuestSession(guest2, Date.now() + 3600000));
    const cart1 = (await store.addCartItem(guest1, {
      variantId: first.variants[0].id,
      quantity: 1,
      expectedVersion: 1,
    }));
    // Second guest also puts the last unit of `first` + one unit of `b` into their cart
    let cart2 = (await store.addCartItem(guest2, {
      variantId: b.variants[0].id,
      quantity: 1,
      expectedVersion: 1,
    }));
    cart2 = (await store.addCartItem(guest2, {
      variantId: first.variants[0].id,
      quantity: 1,
      expectedVersion: cart2.version,
    }));
    (await store.createOrder(
      {
        customer,
        cartVersion: cart1.version,
        expectedPrices: { [first.variants[0].id]: first.priceInKurus },
        expectedTotals: {
          subtotalInKurus: cart1.subtotalInKurus,
          shippingInKurus: cart1.shippingInKurus,
          totalInKurus: cart1.totalInKurus,
        },
      },
      randomUUID(),
      guest1,
    ));
    const before = (await store.product(b.id)).variants[0].stockQuantity;
    await assert.rejects(
      async () =>
        (await store.createOrder(
          {
            customer,
            cartVersion: cart2.version,
            expectedPrices: {
              [b.variants[0].id]: b.priceInKurus,
              [first.variants[0].id]: first.priceInKurus,
            },
            expectedTotals: {
              subtotalInKurus: cart2.subtotalInKurus,
              shippingInKurus: cart2.shippingInKurus,
              totalInKurus: cart2.totalInKurus,
            },
          },
          randomUUID(),
          guest2,
        )),
      (error) => error.code === "INSUFFICIENT_STOCK",
    );
    assert.equal((await store.product(b.id)).variants[0].stockQuantity, before);
    assert.equal((await store.orders()).length, 1);
  } finally {
    store.close();
  }
});

test("backup preserves the database and uploaded image files", async () => {
  const directory = mkdtempSync(join(tmpdir(), "ticket-test-backup-"));
  try {
    const store = (await Store.open(join(directory, "cozi-home.sqlite")));
    const product = (await store
      .products())
      .find((p) => p.variants[0].stockQuantity > 0);
    const guest = hash("backup-test-guest");
    (await store.createGuestSession(guest, Date.now() + 3600000));
    const cart = (await store.addCartItem(guest, {
      variantId: product.variants[0].id,
      quantity: 1,
      expectedVersion: 1,
    }));
    const receipt = (await store.createOrder(
      {
        customer,
        cartVersion: cart.version,
        expectedPrices: { [product.variants[0].id]: product.priceInKurus },
        expectedTotals: {
          subtotalInKurus: cart.subtotalInKurus,
          shippingInKurus: cart.shippingInKurus,
          totalInKurus: cart.totalInKurus,
        },
      },
      randomUUID(),
      guest,
    ));
    const remaining = (await store.product(product.id)).variants[0].stockQuantity;
    (await store.audit("test-operator", "backup.test", receipt.orderId));
    store.close();
    mkdirSync(join(directory, "uploads"));
    const filename = randomUUID() + ".png",
      image = Buffer.from("image-test-bytes");
    writeFileSync(join(directory, "uploads", filename), image);
    const result = spawnSync(
      process.execPath,
      [fileURLToPath(new URL("./backup.mjs", import.meta.url))],
      { encoding: "utf8", env: { ...process.env, DATA_DIRECTORY: directory } },
    );
    assert.equal(result.status, 0, result.stderr);
    const backups = readdirSync(join(directory, "backups"));
    assert.equal(backups.length, 1);
    const backupDirectory = join(directory, "backups", backups[0]);
    const manifest = JSON.parse(
      readFileSync(join(backupDirectory, "manifest.json"), "utf8"),
    );
    assert.equal(manifest.completed, true);
    assert.equal(manifest.imageCount, 1);
    assert.deepEqual(
      readFileSync(join(backupDirectory, "uploads", filename)),
      image,
    );
    const restoredDirectory = join(directory, "restored");
    restoreBackup(backupDirectory, restoredDirectory);
    assert.throws(
      () => restoreBackup(backupDirectory, restoredDirectory),
      /var olmayan/,
    );
    assert.deepEqual(
      readFileSync(join(restoredDirectory, "uploads", filename)),
      image,
    );
    const restored = (await Store.open(join(restoredDirectory, "cozi-home.sqlite")));
    try {
      assert.equal((await restored.products()).length, seed.products.length);
      assert.deepEqual((await restored.order(receipt.orderId)), receipt);
      assert.equal(
        (await restored.product(product.id)).variants[0].stockQuantity,
        remaining,
      );
      assert.equal(
        restored.db.prepare("SELECT count(*) n FROM payment_attempts").get().n,
        1,
      );
      assert.equal(
        restored.db.prepare("SELECT target_id FROM audit_events").get()
          .target_id,
        receipt.orderId,
      );
    } finally {
      restored.close();
    }
  } finally {
    cleanup(directory);
  }
});
