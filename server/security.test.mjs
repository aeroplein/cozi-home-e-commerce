import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID, randomBytes, scryptSync } from "node:crypto";
import { hash } from "./store.mjs";
import { passwordHash, passwordMatches, totpCode } from "./security.mjs";
import {
  customer,
  fixture,
  authenticate,
  prepareCartOrder,
} from "./test-support.mjs";

test("Argon2id hashes are salted and verify legacy scrypt for migration", async () => {
  const digest = await passwordHash("a-test-password");
  assert.match(digest, /^argon2id:v1:/);
  assert.notEqual(digest, await passwordHash("a-test-password"));
  assert.equal(await passwordMatches("a-test-password", digest), true);
  assert.equal(await passwordMatches("wrong", digest), false);
  const salt = randomBytes(16).toString("hex");
  const legacy = `${salt}:${scryptSync("legacy-password", salt, 64).toString("hex")}`;
  assert.equal(await passwordMatches("legacy-password", legacy), true);
  // RFC 6238 SHA-1 test vectors, independent of the verifier.
  // RFC 6238 Appendix B public SHA-1 test vector. Not a deployed credential.
  const rfcSecret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"; // gitleaks:allow
  assert.equal(totpCode(rfcSecret, Math.floor(59 / 30), 8), "94287082");
  assert.equal(totpCode(rfcSecret, Math.floor(1111111109 / 30), 8), "07081804");
});

test("guest sessions isolate receipts, replay keys and expiry without browser-readable tokens", async (t) => {
  const { client, product, store } = await fixture(t);
  const alice = client(),
    bob = client(),
    key = randomUUID();
  const aliceCart = await alice.call("/api/cart/items", "POST", {
    variantId: product.variants[0].id,
    quantity: 1,
    expectedVersion: 0,
  });
  assert.equal(aliceCart.response.status, 200);
  assert.match(aliceCart.response.headers.get("set-cookie"), /HttpOnly/);
  assert.match(aliceCart.response.headers.get("set-cookie"), /SameSite=Strict/);
  const aliceOrderBody = {
    customer,
    cartVersion: aliceCart.data.version,
    expectedPrices: { [product.variants[0].id]: product.priceInKurus },
    expectedTotals: {
      subtotalInKurus: aliceCart.data.subtotalInKurus,
      shippingInKurus: aliceCart.data.shippingInKurus,
      totalInKurus: aliceCart.data.totalInKurus,
    },
  };
  const created = await alice.call(
    "/api/orders",
    "POST",
    {
      ...aliceOrderBody,
      totalInKurus: 1,
      shippingInKurus: 0,
      discount: 999999,
      tax: -1,
    },
    { "Idempotency-Key": key },
  );
  assert.equal(created.response.status, 201);
  assert.ok(created.data.totalInKurus > 1);
  assert.equal(created.data.accessToken, undefined);
  const id = created.data.orderId;
  assert.equal((await bob.call(`/api/orders/${id}`)).response.status, 404);
  assert.equal(
    (
      await bob.call(`/api/orders/${id}`, "GET", undefined, {
        Authorization: `Bearer ${(await store.orderToken(id))}`,
      })
    ).response.status,
    404,
  );
  assert.deepEqual((await bob.call("/api/orders")).data.orders, []);
  const { body: bobBody } = await prepareCartOrder(bob, product);
  assert.equal(
    (await bob.call("/api/orders", "POST", bobBody, { "Idempotency-Key": key }))
      .response.status,
    409,
  );
  assert.equal((await alice.call(`/api/orders/${id}`)).response.status, 200);
  const replay = await alice.call("/api/orders", "POST", aliceOrderBody, {
    "Idempotency-Key": key,
  });
  assert.equal(replay.data.orderId, id);
  assert.equal((await store.orders()).length, 1);
  assert.equal(
    store.db.prepare("SELECT count(*) n FROM payment_attempts").get().n,
    1,
  );
  store.db
    .prepare("UPDATE guest_sessions SET expires_at=0 WHERE token_hash=?")
    .run(hash(alice.jar.get("ticket_guest")));
  assert.equal((await alice.call(`/api/orders/${id}`)).response.status, 404);
  assert.deepEqual((await alice.call("/api/orders")).data.orders, []);
  const bobsOrder = await bob.call("/api/orders", "POST", bobBody, {
    "Idempotency-Key": randomUUID(),
  });
  assert.equal(bobsOrder.response.status, 201);
  const oldCookie = bob.jar.get("ticket_guest");
  assert.equal(
    (await bob.call("/api/guest/logout", "POST", {})).response.status,
    200,
  );
  assert.equal(
    (
      await bob.call(
        `/api/orders/${bobsOrder.data.orderId}`,
        "GET",
        undefined,
        { Cookie: `ticket_guest=${oldCookie}` },
      )
    ).response.status,
    404,
  );
  assert.equal((await store.orders()).length, 2);
});

test("MFA challenges cannot administer, expire, rotate cookies and reject a reused TOTP", async (t) => {
  const { client, store, body } = await fixture(t);
  const owner = client();
  const { secret, step, adminId } = await authenticate(owner);
  const encrypted = store.db
    .prepare("SELECT mfa_secret FROM admin_security WHERE admin_id=?")
    .get(adminId).mfa_secret;
  assert.ok(!encrypted.includes(secret));
  const cookie = owner.jar.get("ticket_admin");
  await owner.call("/api/admin/logout", "POST", {});
  await owner.call("/api/admin/login", "POST", {
    email: "owner@example.test",
    password: "a-unique-test-password",
  });
  assert.notEqual(owner.jar.get("ticket_admin"), cookie);
  for (const [path, method, payload] of [
    ["/api/admin/products", "GET"],
    ["/api/admin/orders", "GET"],
    ["/api/admin/audit", "GET"],
    ["/api/admin/products", "POST", {}],
    ["/api/admin/products/fake", "PUT", {}],
    ["/api/admin/categories", "POST", {}],
    ["/api/admin/uploads", "POST", {}],
    ["/api/admin/orders/fake/status", "PATCH", { status: "cancelled" }],
  ])
    assert.equal(
      (await owner.call(path, method, payload)).response.status,
      403,
      path,
    );
  assert.equal(
    (
      await owner.call("/api/admin/mfa/verify", "POST", {
        code: totpCode(secret, step),
      })
    ).response.status,
    401,
  );
  const verified = await owner.call("/api/admin/mfa/verify", "POST", {
    code: totpCode(secret, step + 1),
  });
  assert.equal(verified.response.status, 200);
  assert.equal((await owner.call("/api/admin/products")).response.status, 200);
  const loggedIn = owner.jar.get("ticket_admin");
  await owner.call("/api/admin/logout", "POST", {});
  await owner.call("/api/admin/login", "POST", {
    email: "owner@example.test",
    password: "a-unique-test-password",
  });
  assert.equal(
    (
      await owner.call("/api/admin/mfa/verify", "POST", {
        code: totpCode(secret, step + 1),
      })
    ).response.status,
    401,
  );
  store.db.prepare("UPDATE admin_sessions SET expires_at=0").run();
  assert.equal(
    (await owner.call("/api/admin/mfa/enroll", "POST", {})).response.status,
    401,
  );
  assert.equal(
    store.db
      .prepare("SELECT token_hash FROM admin_sessions WHERE token_hash=?")
      .get(hash(loggedIn)),
    undefined,
  );
});

test("roles are checked on every request and audit rows commit with changes", async (t) => {
  const { client, store, product } = await fixture(t);
  const owner = client(),
    shopper = client();
  const { adminId } = await authenticate(owner);
  const { body: shopperBody } = await prepareCartOrder(shopper, product);
  const order = (
    await shopper.call("/api/orders", "POST", shopperBody, {
      "Idempotency-Key": randomUUID(),
    })
  ).data;
  const role = (value) =>
    store.db
      .prepare("UPDATE admin_security SET role=? WHERE admin_id=?")
      .run(value, adminId);
  role("catalog");
  assert.equal((await owner.call("/api/admin/products")).response.status, 200);
  assert.equal((await owner.call("/api/admin/orders")).response.status, 403);
  assert.equal(
    (
      await owner.call(`/api/admin/orders/${order.orderId}/status`, "PATCH", {
        status: "cancelled",
      })
    ).response.status,
    403,
  );
  role("fulfillment");
  assert.equal((await owner.call("/api/admin/orders")).response.status, 200);
  assert.equal((await owner.call("/api/admin/products")).response.status, 403);
  assert.equal(
    (await owner.call(`/api/admin/products/${product.id}`, "PUT", product))
      .response.status,
    403,
  );
  assert.equal((await owner.call("/api/admin/audit")).response.status, 403);
  assert.equal(
    (
      await owner.call(`/api/admin/orders/${order.orderId}/status`, "PATCH", {
        status: "cancelled",
      })
    ).response.status,
    403,
  );
  assert.equal(
    (
      await owner.call(`/api/admin/orders/${order.orderId}/status`, "PATCH", {
        status: "shipped",
      })
    ).response.status,
    200,
  );
  role("owner");
  const events = (await owner.call("/api/admin/audit")).data.events;
  assert.ok(
    events.some(
      (e) =>
        e.actor_id === adminId &&
        e.action === "order.status_value" &&
        e.target_id === order.orderId &&
        JSON.parse(e.metadata_json).status === "shipped",
    ),
  );
  assert.ok(events.every((e) => !JSON.stringify(e).includes(customer.email)));
  assert.throws(
    () => store.db.prepare("UPDATE audit_events SET action='forged'").run(),
    /append-only/,
  );
  assert.throws(
    () => store.db.prepare("DELETE FROM audit_events").run(),
    /append-only/,
  );
  const before = store.db
    .prepare("SELECT count(*) n FROM audit_events")
    .get().n;
  await assert.rejects(async () =>
    (await store.audited(adminId, "product.update", product.id, () => {
      throw Error("reject");
    })),
  );
  assert.equal(
    store.db.prepare("SELECT count(*) n FROM audit_events").get().n,
    before,
  );
  role("viewer");
  assert.equal((await owner.call("/api/admin/orders")).response.status, 403);
});

test("HTTPS, proxy trust, cookies and production checkout fail closed", async (t) => {
  const key = randomBytes(32).toString("base64");
  const { client } = await fixture(t, {
    production: true,
    publicOrigin: "https://shop.example.test",
    allowedOrigins: ["https://shop.example.test"],
    trustProxy: "loopback",
    mfaEncryptionKey: key,
  });
  const user = client();
  const redirect = await user.call("/api/health?x=1");
  assert.equal(redirect.response.status, 308);
  assert.equal(
    redirect.response.headers.get("location"),
    "https://shop.example.test/api/health?x=1",
  );
  assert.equal(
    (await user.call("/api/orders", "POST", {})).response.status,
    400,
  );
  const secure = {
    "X-Forwarded-Proto": "https",
    Origin: "https://shop.example.test",
  };
  const health = await user.call("/api/health", "GET", undefined, secure);
  assert.equal(health.response.status, 200);
  assert.equal(
    health.response.headers.get("strict-transport-security"),
    "max-age=31536000",
  );
  assert.match(
    health.response.headers.get("content-security-policy"),
    /script-src 'self';/,
  );
  assert.ok(
    !health.response.headers
      .get("content-security-policy")
      .includes("unsafe-eval"),
  );
  assert.equal(
    health.response.headers.get("x-content-type-options"),
    "nosniff",
  );
  assert.equal(health.response.headers.get("cache-control"), "no-store");
  assert.equal(
    (await user.call("/api/orders", "POST", {}, secure)).data.code,
    "DEMO_CHECKOUT_DISABLED",
  );
  const setup = await user.call(
    "/api/admin/setup",
    "POST",
    {
      token: "security-test-bootstrap",
      email: "owner@example.test",
      password: "unique-test-password",
    },
    secure,
  );
  assert.equal(setup.response.status, 201);
  assert.match(setup.response.headers.get("set-cookie"), /; Secure/);
  const untrusted = await fixture(t, {
    production: true,
    publicOrigin: "https://shop.example.test",
    mfaEncryptionKey: key,
  });
  assert.equal(
    (
      await untrusted
        .client()
        .call("/api/health", "GET", undefined, { "X-Forwarded-Proto": "https" })
    ).response.status,
    308,
  );
});

test("single trusted Render proxy uses the nearest forwarded client for rate limits", async (t) => {
  const { client } = await fixture(t, {
    production: true,
    publicOrigin: "https://shop.example.test",
    allowedOrigins: ["https://shop.example.test"],
    trustProxy: 1,
    mfaEncryptionKey: randomBytes(32).toString("base64"),
  });
  const user = client();
  for (let i = 0; i < 6; i++) {
    const response = await user.call("/api/admin/setup", "POST", {}, {
      "X-Forwarded-Proto": "https",
      "X-Forwarded-For": `203.0.113.${i + 1}, 198.51.100.1`,
      Origin: "https://shop.example.test",
    });
    assert.equal(response.response.status, i === 5 ? 429 : 403);
  }
});

test("cross-site writes, malformed bodies and password guessing are rejected", async (t) => {
  const { client, base } = await fixture(t);
  const user = client();
  assert.equal(
    (
      await user.call(
        "/api/admin/login",
        "POST",
        {},
        { Origin: "https://attacker.test" },
      )
    ).response.status,
    403,
  );
  assert.equal(
    (
      await user.call(
        "/api/orders",
        "POST",
        {},
        { "Sec-Fetch-Site": "cross-site" },
      )
    ).response.status,
    403,
  );
  assert.equal(
    (
      await fetch(base + "/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        body: "{}",
      })
    ).status,
    415,
  );
  assert.equal(
    (await user.call("/api/admin/login", "POST", [])).response.status,
    400,
  );
  assert.equal(
    (await user.call("/api/admin/login", "POST", null)).response.status,
    400,
  );
  for (let i = 0; i < 8; i++)
    assert.equal(
      (
        await user.call("/api/admin/login", "POST", {
          email: "nobody@example.test",
          password: "wrong",
        })
      ).response.status,
      401,
    );
  const limited = await user.call("/api/admin/login", "POST", {
    email: "nobody@example.test",
    password: "wrong",
  });
  assert.equal(limited.response.status, 429);
  assert.ok(Number(limited.response.headers.get("retry-after")) > 0);
});

test("simultaneous requests cannot sell the last item twice", async (t) => {
  const { client, store, product } = await fixture(t);
  const update = structuredClone(product);
  update.variants[0].stockQuantity = 1;
  (await store.saveProduct(update, update.id));
  const buyers = [client(), client()];
  const prepared = await Promise.all(
    buyers.map((user) => prepareCartOrder(user, update, 1)),
  );
  const outcomes = await Promise.all(
    buyers.map((user, idx) =>
      user.call("/api/orders", "POST", prepared[idx].body, {
        "Idempotency-Key": randomUUID(),
      }),
    ),
  );
  assert.deepEqual(outcomes.map((v) => v.response.status).sort(), [201, 409]);
  assert.equal((await store.product(product.id)).variants[0].stockQuantity, 0);
  assert.equal((await store.orders()).length, 1);
});
