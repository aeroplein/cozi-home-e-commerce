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

test("one demo job publishes six scores atomically for the same guest and model", async (t) => {
  const key = randomBytes(32).toString("base64url");
  const backend = sqliteBackend(":memory:");
  const demoPayments = await openDemoPayments(backend, key);
  t.after(() => demoPayments.close());
  const { client, product, store } = await fixture(t, { demoPayments });
  const guest = client(), other = client(), worker = client();
  const auth = { Authorization: `Bearer ${key}` };
  const { cart } = await prepareCartOrder(guest, product);
  await prepareCartOrder(other, product);
  const payload = {
    attempt: randomUUID(), scenario: "compare", expectedAmount: cart.totalInKurus, cartVersion: cart.version,
  };
  const post = (body) => guest.call("/api/demo-payments", "POST", body);
  const claim = async () => (await worker.call("/api/internal/demo-payments/claim", "POST", {}, auth)).data.jobs;
  const result = (job, values) => worker.call(
    `/api/internal/demo-payments/${job.id}/result`, "POST",
    { lease: job.lease, modelVersion: "test-model", ...values }, auth,
  );
  const payment = await post(payload);
  assert.equal(payment.response.status, 202);
  assert.equal((await post({ ...payload, scenario: "routine" })).response.status, 409);
  const path = `/api/demo-payments/${payment.data.id}`;
  const jobs = await claim();
  assert.equal(jobs.length, 1);
  const [job] = jobs;
  assert.equal(job.scenario, "compare");
  assert.equal(job.amount, cart.totalInKurus);
  const original = { routine: 0, local: 0.3, unusual: 1 };
  const comparison = { ...original, frictionless: 0, longGap: 0.1, oneRecent: 0.4 };
  const valid = { score: 1, comparison };
  for (const bad of [
    { score: 1 }, { score: null, comparison }, { score: 0.9, comparison },
    { score: 1, comparison: { routine: 0, unusual: 1 } },
    { score: 1, comparison: original },
    { score: 1, comparison: { ...comparison, frictionless: null } },
    { score: 1, comparison: { ...comparison, longGap: 1.01 } },
    { score: 1, comparison: { ...comparison, oneRecent: -0.1 } },
    { score: 1, comparison: { ...comparison, extra: 0.5 } },
    { score: 1, comparison: { ...comparison, local: -0.1 } },
    { score: 1, comparison: { ...comparison, routine: 1.1 } },
    { score: 1, comparison: { ...comparison, local: "0.3" } },
  ]) assert.equal((await result(job, bad)).response.status, 400);
  assert.deepEqual((await guest.call(path)).data, payment.data);
  assert.equal((await result(job, { score: null })).response.status, 200);
  const [retry] = await claim();
  assert.equal((await result(job, valid)).response.status, 409);
  assert.equal((await result(retry, valid)).response.status, 200);
  assert.equal((await result(retry, valid)).response.status, 409);
  const expected = { ...payment.data, ...valid, state: "scored", modelVersion: "test-model" };
  assert.deepEqual((await guest.call(path)).data, expected);
  assert.deepEqual((await post(payload)).data, expected);
  assert.equal((await other.call(path)).response.status, 404);
  assert.equal(store.db.prepare("SELECT COUNT(*) AS n FROM orders").get().n, 0);

  backend.raw.prepare("UPDATE demo_payments SET created_at=0 WHERE id=?").run(job.id);
  assert.equal((await guest.call(path)).response.status, 404);
  await post({ ...payload, attempt: randomUUID(), scenario: "unusual" });
  assert.equal(backend.raw.prepare("SELECT COUNT(*) AS n FROM demo_comparisons").get().n, 0);
  assert.equal(backend.raw.prepare("SELECT COUNT(*) AS n FROM demo_controls").get().n, 0);
  const [single] = await claim();
  assert.equal((await result(single, valid)).response.status, 400);
  assert.equal((await result(single, { score: 1 })).response.status, 200);

  // An older completed record has only the three original measurements.
  const old = await post({ ...payload, attempt: randomUUID() });
  backend.raw.prepare("UPDATE demo_payments SET state='scored', score=1, model_version='v1' WHERE id=?")
    .run(old.data.id);
  backend.raw.prepare("INSERT INTO demo_comparisons VALUES (?,?,?)").run(old.data.id, 0, 0.3);
  const previous = await guest.call(`/api/demo-payments/${old.data.id}`);
  assert.deepEqual(previous.data.comparison, original);
});
