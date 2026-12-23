import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";
import { existsSync, linkSync, mkdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { DatabaseSync } from "node:sqlite";

export const DATABASE_FILENAME = "cozi-home.sqlite";
export const LEGACY_DATABASE_FILENAME = "ticket.sqlite";
export const SUPPORTED_BACKUP_DATABASES = [
  DATABASE_FILENAME,
  LEGACY_DATABASE_FILENAME,
];

export function resolveSqliteDatabasePath(dataDirectory) {
  const target = join(dataDirectory, DATABASE_FILENAME);
  const legacy = join(dataDirectory, LEGACY_DATABASE_FILENAME);
  if (existsSync(target) || !existsSync(legacy)) return target;
  // VACUUM INTO snapshots every commit, including WAL frames that a checkpoint
  // cannot flush while another process reads. Publish only a complete file.
  const partial = `${target}.${randomUUID()}.partial`;
  try {
    const db = new DatabaseSync(legacy);
    try {
      db.exec("PRAGMA busy_timeout=5000;");
      db.prepare("VACUUM INTO ?").run(partial);
    } finally {
      db.close();
    }
    // Unlike rename, link never replaces a database published by another process.
    linkSync(partial, target);
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
  } finally {
    rmSync(partial, { force: true });
  }
  return target;
}

function serialQueue() {
  let tail = Promise.resolve();
  return (action) => {
    const result = tail.then(action);
    tail = result.catch(() => {});
    return result;
  };
}

export function sqliteBackend(filename) {
  if (filename !== ":memory:")
    mkdirSync(dirname(filename), { recursive: true });
  const raw = new DatabaseSync(filename);
  raw.exec(
    "PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL;",
  );
  const executor = {
    get: (sql, args) => raw.prepare(sql).get(...args),
    all: (sql, args) => raw.prepare(sql).all(...args),
    run: (sql, args) => raw.prepare(sql).run(...args),
    script: (sql) => raw.exec(sql),
  };
  const exclusively = serialQueue();
  return {
    kind: "sqlite",
    raw,
    query: (action) => exclusively(() => action(executor)),
    transaction: (action) =>
      exclusively(async () => {
        raw.exec("BEGIN IMMEDIATE");
        try {
          const value = await action(executor);
          raw.exec("COMMIT");
          return value;
        } catch (error) {
          if (raw.isTransaction) raw.exec("ROLLBACK");
          throw error;
        }
      }),
    close: () => raw.close(),
  };
}

export async function tursoBackend({ url, authToken }) {
  const parsed = URL.parse(url ?? "");
  if (
    parsed?.protocol !== "libsql:" ||
    parsed.username ||
    parsed.password ||
    parsed.search ||
    parsed.hash ||
    !authToken
  )
    throw Error("A secure Turso URL and server token are required.");
  const { createClient } = await import("@libsql/client");
  return libsqlBackend(createClient({ url, authToken, intMode: "number" }));
}

export function libsqlBackend(client) {
  const writeQueue = serialQueue();
  function executor(connection) {
    return {
      async get(sql, args) {
        return (await connection.execute({ sql, args })).rows[0];
      },
      async all(sql, args) {
        return (await connection.execute({ sql, args })).rows;
      },
      async run(sql, args) {
        const result = await connection.execute({ sql, args });
        return {
          changes: result.rowsAffected,
          lastInsertRowid: result.lastInsertRowid,
        };
      },
      script(sql) {
        return connection.executeMultiple(sql);
      },
    };
  }
  return {
    kind: "turso",
    query: (action) => action(executor(client)),
    transaction: (action) =>
      writeQueue(async () => {
        const tx = await client.transaction("write");
        try {
          const value = await action(executor(tx));
          await tx.commit();
          return value;
        } catch (error) {
          if (!tx.closed) await tx.rollback().catch(() => {});
          throw error;
        } finally {
          tx.close();
        }
      }),
    close: () => client.close(),
  };
}

export async function hasColumn(db, table, column) {
  return Boolean(
    await db.get(
      "SELECT 1 AS found FROM pragma_table_info(?) WHERE name=?",
      table,
      column,
    ),
  );
}

// Table and column names below are fixed literals from the caller, never input.
export async function renameColumn(db, table, from, to) {
  if (await hasColumn(db, table, from))
    await db.run(`ALTER TABLE ${table} RENAME COLUMN ${from} TO ${to}`);
}

export async function renameTable(db, from, to) {
  const exists = await db.get(
    "SELECT 1 AS found FROM sqlite_master WHERE type='table' AND name=?",
    from,
  );
  if (exists) await db.run(`ALTER TABLE ${from} RENAME TO ${to}`);
}

export function database(backend) {
  const scope = new AsyncLocalStorage();
  const query = (action) => {
    const current = scope.getStore();
    return current ? action(current.executor) : backend.query(action);
  };
  return {
    kind: backend.kind,
    raw: backend.raw,
    get: (sql, ...args) => query((executor) => executor.get(sql, args)),
    all: (sql, ...args) => query((executor) => executor.all(sql, args)),
    run: (sql, ...args) => query((executor) => executor.run(sql, args)),
    script: (sql) => query((executor) => executor.script(sql)),
    close: () => backend.close(),
    async transaction(action) {
      const current = scope.getStore();
      if (!current)
        return backend.transaction((executor) =>
          scope.run({ executor, next: 0 }, () => action(executor)),
        );
      const savepoint = `nested_${++current.next}`;
      const { executor } = current;
      await executor.run(`SAVEPOINT ${savepoint}`, []);
      try {
        const result = await action(executor);
        await executor.run(`RELEASE ${savepoint}`, []);
        return result;
      } catch (error) {
        await executor.run(`ROLLBACK TO ${savepoint}`, []);
        await executor.run(`RELEASE ${savepoint}`, []);
        throw error;
      }
    },
  };
}
