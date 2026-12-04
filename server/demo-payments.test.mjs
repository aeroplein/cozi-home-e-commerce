import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import test from "node:test";
import { sqliteBackend } from "./database.mjs";
import { openDemoPayments } from "./demo-payments.mjs";
import { fixture, prepareCartOrder } from "./test-support.mjs";

test("published checkout simulates payment without touching orders or stock", async (t) => {
  const key = randomBytes(32).toString("base64url");
  const demoPayments = await openDemoPayments(sqliteBackend(":memory:"), key);
  t.after(() => demoPayments.close());
  const origin = "https://shop.example.test";
  const { client, store, product } = await fixture(t, {
    production: true, publicOrigin: origin, allowedOrigins: [origin],
    trustProxy: "loopback", mfaEncryptionKey: randomBytes(32).toString("base64"),
    demoPayments,
  });
  const tls = { "X-Forwarded-Proto": "https", Origin: origin };
  const browser = () => {
    const agent = client();
    return {
      call: (path, method, body, headers = {}) =>
        agent.call(path, method, body, { ...tls, ...headers }),
    };
  };
  const guest = browser(), other = browser(), worker = browser();
  const auth = { Authorization: `Bearer ${key}` };
  const before = store.db.prepare("SELECT stock_quantity FROM variants WHERE id=?").get(product.variants[0].id);
  const tables = ["orders", "payment_attempts", "stock_movements"];
  const counts = () => tables.map((table) => store.db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n);
  const countsBefore = counts();
  const { cart } = await prepareCartOrder(guest, product);
  const body = { attempt: randomUUID(), cartVersion: cart.version, expectedAmount: cart.totalInKurus, scenario: "routine" };
  const post = (payload) => guest.call("/api/demo-payments", "POST", payload);
  assert.equal((await post({ ...body, expectedAmount: 1 })).response.status, 409);
  assert.equal((await post({ ...body, unexpected: true })).response.status, 400);
  const [first, repeat] = await Promise.all([post(body), post(body)]);
  assert.equal(first.response.status, 202);
  assert.equal(repeat.data.id, first.data.id);
  assert.equal(first.data.amountInKurus, cart.totalInKurus);
  const path = `/api/demo-payments/${first.data.id}`;
  assert.equal((await other.call(path)).response.status, 404);
  const claim = (headers) => worker.call("/api/internal/demo-payments/claim", "POST", {}, headers);
  assert.equal((await claim()).response.status, 401);
  const jobs = (await claim(auth)).data.jobs;
  assert.equal(jobs.length, 1);
  assert.deepEqual(Object.keys(jobs[0]).sort(), ["amount", "created", "id", "lease", "scenario"]);
  const result = (lease, score) => worker.call(
    `/api/internal/demo-payments/${first.data.id}/result`, "POST",
    { lease, score, modelVersion: "test-model" }, auth,
  );
  assert.equal((await result(randomUUID(), 0.5)).response.status, 409);
  assert.equal((await result(jobs[0].lease, null)).response.status, 200);
  const retry = (await claim(auth)).data.jobs[0];
  assert.equal(retry.id, first.data.id);
  assert.notEqual(retry.lease, jobs[0].lease);
  assert.equal((await result(retry.lease, 0.25)).response.status, 200);
  assert.equal((await guest.call(path)).data.score, 0.25);
  assert.equal((await guest.call("/api/orders", "POST", {})).data.code, "DEMO_CHECKOUT_DISABLED");
  assert.deepEqual(counts(), countsBefore);
  assert.deepEqual(store.db.prepare("SELECT stock_quantity FROM variants WHERE id=?").get(product.variants[0].id), before);
});
