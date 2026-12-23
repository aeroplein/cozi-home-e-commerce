import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve, sep } from "node:path";
import test from "node:test";
import { createClient } from "@libsql/client";
import { readCatalogBackup, transferCatalog } from "./catalog-transfer.mjs";
import { libsqlBackend } from "./database.mjs";
import { localImages, supabaseImages } from "./image-storage.mjs";
import { hash, SCHEMA_VERSION, Store } from "./store.mjs";
import { fixture, orderBodyFromCart } from "./test-support.mjs";

test("Supabase missing objects are distinguished from other 400 errors", async () => {
  const image = (body) => supabaseImages({
    url: "https://example.com", key: "test", bucket: "catalog",
    request: async () => new Response(JSON.stringify(body), { status: 400 }),
  });
  assert.equal(await image({ statusCode: "404", error: "not_found", message: "Object not found" }).get("a.png"), null);
  await assert.rejects(image({ statusCode: "400", error: "bad_request", message: "Bad request" }).get("a.png"), /Catalog image read failed/);
});

async function scratch(t) {
  const directory = await mkdtemp(join(tmpdir(), "cozi-transfer-"));
  t.after(async () => {
    if (
      !resolve(directory).startsWith(resolve(tmpdir()) + sep + "cozi-transfer-")
    )
      throw Error("Unsafe test cleanup target");
    await rm(directory, { recursive: true, force: true, maxRetries: 3 });
  });
  return directory;
}

test("libSQL preserves transactions, last-stock protection, replay and audit constraints", async () => {
  const url = "file::memory:";
  const store = await Store.open(undefined, {
    backend: libsqlBackend(createClient({ url })),
  });
  try {
    const product = (await store.products()).find(
      (p) => p.variants[0].stockQuantity > 0,
    );
    const variant = product.variants[0].id;
    await store.database.run(
      "UPDATE variants SET stock_quantity=1 WHERE id=?",
      variant,
    );
    const owners = [hash(randomUUID()), hash(randomUUID())];
    async function prepare(owner) {
      const empty = await store.createGuestSession(owner, Date.now() + 60_000);
      return store.addCartItem(owner, {
        variantId: variant,
        quantity: 1,
        expectedVersion: empty.version,
      });
    }
    const carts = [];
    for (const owner of owners) carts.push(await prepare(owner));
    const keys = owners.map(() => randomUUID());
    const bodies = carts.map((cart) => orderBodyFromCart(cart));
    await store.database.script(`
    CREATE TRIGGER test_payment_failure BEFORE INSERT ON payment_attempts
    BEGIN SELECT RAISE(ABORT, 'test rollback'); END;
  `);
    await assert.rejects(
      store.createOrder(bodies[0], keys[0], owners[0]),
      /test rollback/,
    );
    assert.equal((await store.cart(owners[0])).items.length, 1);
    assert.equal(
      (await store.product(product.id)).variants[0].stockQuantity,
      1,
    );
    assert.equal((await store.orders()).length, 0);
    await store.database.script("DROP TRIGGER test_payment_failure;");
    const outcomes = await Promise.allSettled(
      owners.map((owner, index) =>
        store.createOrder(bodies[index], keys[index], owner),
      ),
    );
    const winner = outcomes.findIndex(
      (result) => result.status === "fulfilled",
    );
    assert.equal(
      outcomes.filter((result) => result.status === "fulfilled").length,
      1,
    );
    assert.equal(outcomes[1 - winner].reason.code, "INSUFFICIENT_STOCK");
    assert.equal((await store.orders()).length, 1);
    assert.equal(
      (await store.product(product.id)).variants[0].stockQuantity,
      0,
    );
    const replay = await store.createOrder(
      bodies[winner],
      keys[winner],
      owners[winner],
    );
    assert.equal(replay.orderId, outcomes[winner].value.orderId);
    await assert.rejects(
      store.createOrder(bodies[winner], keys[winner], owners[1 - winner]),
      { code: "IDEMPOTENCY_CONFLICT" },
    );
    await store.logoutGuest(owners[1 - winner]);
    assert.equal(
      await store.activeGuest(owners[1 - winner], Date.now()),
      undefined,
    );
    await store.audit("fixture", "fixture.create", variant);
    await assert.rejects(
      store.database.run("DELETE FROM audit_events"),
      /append-only/,
    );
  } finally {
    store.close();
  }
});

test("schema initialization uses statements on the active transaction", async () => {
  const client = createClient({ url: "file::memory:" });
  const backend = libsqlBackend(client);
  const transaction = backend.transaction;
  backend.transaction = (action) => transaction((executor) =>
    action({
      ...executor,
      script: () => { throw Error("script must not be used"); },
      run: (sql, args) => {
        if (/^PRAGMA\s+user_version\s*=/i.test(sql))
          throw Error("remote user_version writes are unavailable");
        return executor.run(sql, args);
      },
    }),
  );
  const store = await Store.open(undefined, { backend });
  try {
    assert.equal((await store.database.get("SELECT version FROM cozi_schema_version WHERE id=1")).version, SCHEMA_VERSION);
    assert.ok((await store.catalog()).products.length > 0);
  } finally {
    store.close();
  }
});

test("catalog backup import preserves referenced photos, excludes accounts and repeats safely", async (t) => {
  const directory = await scratch(t);
  const sqlite = await Store.open(join(directory, "cozi-home.sqlite"));
  try {
    await sqlite.insertAdmin(
      randomUUID(),
      "fixture@example.test",
      "fixture",
      new Date().toISOString(),
    );
  } finally {
    sqlite.close();
  }
  await writeFile(
    join(directory, "manifest.json"),
    JSON.stringify({
      completed: true,
      database: "cozi-home.sqlite",
    }),
  );
  const data = await readCatalogBackup(directory);
  assert.ok(data.summary.images > 0);
  const client = createClient({ url: "file::memory:" });
  const target = await Store.open(undefined, {
    seed: false,
    backend: libsqlBackend(client),
  });
  t.after(() => target.close());
  const images = localImages(join(directory, "target-images"));
  assert.equal(await transferCatalog(client, images, data), "imported");
  assert.equal(await transferCatalog(client, images, data), "already-imported");
  assert.equal((await target.products()).length, data.summary.products);
  assert.ok(!(await target.firstAdmin()));
  for (const [name, bytes] of data.images)
    assert.deepEqual(await images.get(name), bytes);
  await assert.rejects(
    transferCatalog(client, images, {
      ...data,
      summary: { ...data.summary, identity: "different" },
    }),
    /empty/,
  );
});

test("packaged photos are still served while image storage is down", async (t) => {
  const down = () => {
    throw Error("Catalog image storage is unavailable.");
  };
  const { base } = await fixture(t, {
    imageStorage: { get: down, put: down, remove: down },
  });
  const headers = { accept: "image/avif,image/webp,*/*" };
  const name = "55709133-1082-4905-b6e0-826e09d57215.png";
  const packaged = await fetch(`${base}/uploads/${name}`, { headers });
  assert.equal(packaged.status, 200);
  assert.equal(packaged.headers.get("content-type"), "image/webp");
  // A photo that only exists in storage must stay an error, not a false 404.
  const uploaded = await fetch(`${base}/uploads/${randomUUID()}.png`, {
    headers,
  });
  assert.equal(uploaded.status, 500);
});

test("packaged photos are sent as small WebP files to browsers that accept it", async (t) => {
  let reads = 0;
  const get = async () => {
    reads++;
    return null;
  };
  const { base } = await fixture(t, {
    imageStorage: { get, put: get, remove: get },
  });
  const url = `${base}/uploads/55709133-1082-4905-b6e0-826e09d57215.png`;
  const webp = await fetch(url, { headers: { accept: "image/webp,*/*" } });
  assert.equal(webp.status, 200);
  assert.equal(webp.headers.get("content-type"), "image/webp");
  assert.equal(webp.headers.get("vary"), "Accept");
  assert.equal(
    webp.headers.get("cache-control"),
    "public, max-age=31536000, immutable",
  );
  assert.ok((await webp.arrayBuffer()).byteLength < 400 * 1024);
  const small = await fetch(`${url}?w=640`, { headers: { accept: "image/webp" } });
  assert.equal(small.headers.get("content-type"), "image/webp");
  assert.ok((await small.arrayBuffer()).byteLength < 64 * 1024);
  assert.equal(reads, 0, "packaged photos need no storage round trip");
  // Clients without WebP support still get the stored original.
  assert.equal((await fetch(url, { headers: { accept: "image/png" } })).status, 404);
  assert.equal(reads, 1);
});
