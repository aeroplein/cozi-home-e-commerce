import assert from "node:assert/strict";
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { resolveSqliteDatabasePath } from "./database.mjs";

function scratch(t) {
  const directory = mkdtempSync(join(tmpdir(), "cozi-rename-"));
  const open = [];
  t.after(() => {
    for (const db of open) if (db.isOpen) db.close();
    rmSync(directory, { recursive: true, force: true });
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
