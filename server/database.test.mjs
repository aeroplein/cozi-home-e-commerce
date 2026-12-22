import assert from "node:assert/strict";
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { createClient } from "@libsql/client";
import {
  libsqlBackend,
  resolveSqliteDatabasePath,
  sqliteBackend,
} from "./database.mjs";
import { openDemoPayments } from "./demo-payments.mjs";
import { Store } from "./store.mjs";

function scratch(t) {
  const directory = mkdtempSync(join(tmpdir(), "cozi-rename-"));
  const open = [];
  t.after(() => {
    for (const db of open) if (db.isOpen) db.close();
    try {
      rmSync(directory, { recursive: true, force: true });
    } catch (error) {
      // Windows keeps a file-backed libSQL handle open until process exit.
      if (error.code !== "EPERM" && error.code !== "EBUSY") throw error;
    }
  });
  return {
    directory,
    connect(name) {
      const db = new DatabaseSync(join(directory, name));
      open.push(db);
      return db;
    },
  };
}
const count = (db) => db.prepare("SELECT count(*) AS n FROM t").get().n;

test("renaming the database keeps commits an open reader holds in the WAL", (t) => {
  const { directory, connect } = scratch(t);
  const writer = connect("ticket.sqlite");
  writer.exec(
    "PRAGMA journal_mode=WAL; CREATE TABLE t(x); INSERT INTO t VALUES (1); PRAGMA wal_checkpoint(TRUNCATE);",
  );
  // A still-running old server with a read snapshot blocks the checkpoint.
  const reader = connect("ticket.sqlite");
  reader.exec("BEGIN");
  count(reader);
  writer.exec("INSERT INTO t VALUES (2)");

  const target = resolveSqliteDatabasePath(directory);

  assert.equal(target, join(directory, "cozi-home.sqlite"));
  assert.equal(count(connect("cozi-home.sqlite")), 2);
  assert.equal(count(writer), 2);
});

test("an existing database is never overwritten by the legacy file", (t) => {
  const { directory, connect } = scratch(t);
  connect("ticket.sqlite").exec("CREATE TABLE t(x); INSERT INTO t VALUES (1)");
  connect("cozi-home.sqlite").exec("CREATE TABLE t(x)");
  resolveSqliteDatabasePath(directory);
  assert.equal(count(connect("cozi-home.sqlite")), 0);
});

test("a failed rename publishes no database and leaves no partial file", (t) => {
  const { directory } = scratch(t);
  writeFileSync(join(directory, "ticket.sqlite"), "not a database".repeat(100));
  assert.throws(() => resolveSqliteDatabasePath(directory));
  assert.equal(existsSync(join(directory, "cozi-home.sqlite")), false);
  assert.deepEqual(readdirSync(directory), ["ticket.sqlite"]);
});

const schemaV3 = readFileSync(
  new URL("./fixtures/schema-v3.sql", import.meta.url),
  "utf8",
);
const rowsV3 = `
  INSERT INTO admins VALUES ('a1','owner@example.test','hash','2026-01-01');
  INSERT INTO admin_security VALUES ('a1','catalog','sealed',7);
  INSERT INTO admin_sessions VALUES ('session','a1',9999999999999);
  INSERT INTO session_security VALUES ('session',1,NULL);
  INSERT INTO uploads VALUES ('u1','/uploads/a.png','image/png',3,'a1','2026-01-01');
  INSERT INTO categories VALUES ('c1','','2026-01-01');
  INSERT INTO products VALUES ('p1','p','c1',100,NULL,'active',0,0,1,'2026-01-01','2026-01-01');
  INSERT INTO variants VALUES ('v1','p1','SKU','#000000',5,'',0,0);
  INSERT INTO guest_sessions VALUES ('guest',9999999999999);
  INSERT INTO guest_carts VALUES ('guest',2,'[]','2026-01-01');
  INSERT INTO cart_items VALUES ('guest','v1',1,'2026-01-01');
  INSERT INTO orders VALUES ('o1','old','key','request','preparing','card_demo','{}',100,0,100,'2026-01-01','2026-01-04');
  INSERT INTO order_owners VALUES ('o1','guest');
  INSERT INTO settings VALUES ('order_secret','secret');
  INSERT INTO settings VALUES ('seed_complete','1');
`;

for (const [kind, connect] of [
  ["sqlite", (path) => sqliteBackend(path)],
  ["turso", (path) => libsqlBackend(createClient({ url: `file:${path}` }))],
])
  test(`schema v4 renames keep every v3 row (${kind})`, async (t) => {
    const { directory, connect: raw } = scratch(t);
    const old = raw("v3.sqlite");
    old.exec(schemaV3 + rowsV3 + "PRAGMA user_version = 3;");
    old.close();
    const path = join(directory, "v3.sqlite").replaceAll("\\", "/");

    // Opening twice proves the renames are safe to repeat.
    for (let attempt = 0; attempt < 2; attempt++) {
      const store = await Store.open(undefined, { backend: connect(path) });
      try {
        assert.equal((await store.adminSession("session", 0)).role, "catalog");
        assert.equal((await store.adminSecurity("a1")).last_totp_step, 7);
        assert.equal((await store.activeGuest("guest", 0)).guest_hash, "guest");
        assert.ok(await store.guestOwnsOrder("o1", "guest"));
        const get = (sql) => store.database.get(sql);
        assert.equal((await get("SELECT url FROM uploads")).url, "/uploads/a.png");
        assert.equal((await get("SELECT quantity FROM cart_items")).quantity, 1);
        assert.equal((await get("SELECT total_kurus FROM orders")).total_kurus, 100);
        assert.equal(
          (await get("SELECT count(*) AS n FROM pragma_table_info('orders') WHERE name='access_token_hash'")).n,
          0,
        );
        assert.equal(
          (await get("SELECT count(*) AS n FROM settings WHERE key='order_secret'")).n,
          0,
        );
        assert.deepEqual(await store.database.all("PRAGMA foreign_key_check"), []);
      } finally {
        store.close();
      }
    }
  });

test("demo queue renames keep scored comparisons", async (t) => {
  const { directory, connect } = scratch(t);
  const old = connect("demo.sqlite");
  const id = "11111111-1111-4111-8111-111111111111";
  old.exec(`
    CREATE TABLE demo_payments (
      id TEXT PRIMARY KEY, owner TEXT NOT NULL, attempt TEXT NOT NULL,
      cart_version INTEGER NOT NULL, amount INTEGER NOT NULL, scenario TEXT NOT NULL,
      created INTEGER NOT NULL, state TEXT NOT NULL DEFAULT 'pending',
      lease TEXT, lease_until INTEGER, tries INTEGER NOT NULL DEFAULT 0,
      score REAL, model_version TEXT, UNIQUE(owner, attempt));
    CREATE TABLE demo_comparisons (
      payment_id TEXT PRIMARY KEY REFERENCES demo_payments(id) ON DELETE CASCADE,
      routine REAL NOT NULL, local_score REAL NOT NULL);
    CREATE TABLE demo_controls (
      payment_id TEXT PRIMARY KEY REFERENCES demo_comparisons(payment_id) ON DELETE CASCADE,
      frictionless REAL NOT NULL, long_gap REAL NOT NULL, one_recent REAL NOT NULL);
    INSERT INTO demo_payments VALUES ('${id}','o','a',1,500,'compare',123,'scored',NULL,NULL,1,0.9,'v1');
    INSERT INTO demo_comparisons VALUES ('${id}',0.1,0.2);
    INSERT INTO demo_controls VALUES ('${id}',0.3,0.4,0.5);
  `);
  old.close();
  const key = "k".repeat(43);
  for (let attempt = 0; attempt < 2; attempt++)
    (await openDemoPayments(sqliteBackend(join(directory, "demo.sqlite")), key)).close();
  const db = connect("demo.sqlite");
  assert.deepEqual(
    { ...db.prepare(`SELECT p.amount_kurus, p.created_at, c.routine_score, c.local_score,
        x.frictionless_score, x.long_gap_score, x.one_recent_score
        FROM demo_payments p JOIN demo_comparisons c ON c.payment_id=p.id
        JOIN demo_controls x ON x.payment_id=p.id`).get() },
    {
      amount_kurus: 500, created_at: 123, routine_score: 0.1, local_score: 0.2,
      frictionless_score: 0.3, long_gap_score: 0.4, one_recent_score: 0.5,
    },
  );
});
