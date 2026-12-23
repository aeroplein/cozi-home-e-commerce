import "dotenv/config";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  imageContentMime,
  imageMime,
  localImages,
  supabaseImages,
} from "./image-storage.mjs";
import {
  SUPPORTED_BACKUP_DATABASES,
  libsqlBackend,
} from "./database.mjs";
import { Store } from "./store.mjs";

// Export only catalog tables. In particular, stock movement references may
// identify orders, so the catalog carries stock balances rather than that history.
const tables = {
  categories: "id image created_at",
  category_texts: "category_id language name description",
  products:
    "id slug category_id price_kurus original_price_kurus status is_new is_curated version created_at updated_at",
  product_texts:
    "product_id language name short_description description dimensions material origin care badge",
  product_images: "product_id role url",
  variants: "id product_id sku hex stock_quantity image archived sort_order",
  variant_texts: "variant_id language name",
};
const digest = (value) => createHash("sha256").update(value).digest("hex");
const seedDirectory = fileURLToPath(new URL("./seed/assets/", import.meta.url));
const marker = "catalog_transfer_v1";

export async function readCatalogBackup(directory) {
  const manifest = JSON.parse(
    await readFile(join(directory, "manifest.json"), "utf8"),
  );
  if (
    manifest.completed !== true ||
    !SUPPORTED_BACKUP_DATABASES.includes(manifest.database)
  )
    throw Error("Expected a completed SQLite backup.");
  const db = new DatabaseSync(join(directory, manifest.database), {
    readOnly: true,
  });
  const catalog = {};
  try {
    if (
      db.prepare("PRAGMA integrity_check").get().integrity_check !== "ok" ||
      db.prepare("PRAGMA foreign_key_check").all().length
    )
      throw Error("Catalog backup failed its database integrity check.");
    for (const [table, columns] of Object.entries(tables)) {
      const fields = columns.split(" ");
      catalog[table] = db
        .prepare(
          `SELECT ${fields.join(",")} FROM ${table} ORDER BY ${fields.slice(0, 2).join(",")}`,
        )
        .all()
        .map((row) => fields.map((field) => row[field]));
    }
  } finally {
    db.close();
  }
  if (!catalog.products.length) throw Error("The backup contains no products.");

  const refs = new Set(
    [
      ...catalog.categories.map((row) => row[1]),
      ...catalog.product_images.map((row) => row[2]),
      ...catalog.variants.map((row) => row[5]),
    ].filter(Boolean),
  );
  const backupImages = localImages(join(directory, "uploads"));
  const packagedImages = localImages(seedDirectory);
  const images = new Map();
  let external = 0;
  for (const ref of [...refs].sort()) {
    if (!ref.startsWith("/uploads/")) {
      const url = URL.parse(ref);
      if (url?.protocol !== "https:" || url.username || url.password)
        throw Error(
          "The catalog contains an invalid external image reference.",
        );
      external++;
      continue;
    }
    const name = ref.slice("/uploads/".length);
    const mime = imageMime(name);
    if (!mime) throw Error("The catalog contains an invalid upload reference.");
    const [backedUp, packaged] = await Promise.all([
      backupImages.get(name),
      packagedImages.get(name),
    ]);
    if (backedUp && packaged && digest(backedUp) !== digest(packaged))
      throw Error(`Catalog image conflicts with bundled asset: ${name}`);
    const bytes = backedUp ?? packaged;
    if (
      !bytes ||
      bytes.length > 5 * 1024 * 1024 ||
      imageContentMime(bytes) !== mime
    )
      throw Error(`Catalog image is missing or invalid: ${name}`);
    images.set(name, bytes);
  }
  const identity = digest(
    JSON.stringify([
      catalog,
      [...images].map(([name, bytes]) => [name, digest(bytes)]),
    ]),
  );
  return {
    catalog,
    images,
    summary: {
      identity,
      products: catalog.products.length,
      categories: catalog.categories.length,
      variants: catalog.variants.length,
      images: images.size,
      external,
    },
  };
}

export async function transferCatalog(
  client,
  storage,
  { catalog, images, summary },
) {
  async function targetState(executor) {
    const result = await executor.execute({
      sql: "SELECT value FROM settings WHERE key=?",
      args: [marker],
    });
    const imported = result.rows[0]?.value;
    if (imported === summary.identity) return "already-imported";
    if (
      imported ||
      (await executor.execute("SELECT 1 FROM categories LIMIT 1")).rows
        .length ||
      (await executor.execute("SELECT 1 FROM products LIMIT 1")).rows.length
    )
      throw Error("The target catalog must be empty.");
    return "empty";
  }
  if ((await targetState(client)) === "already-imported")
    return "already-imported";
  for (const [name, bytes] of images) {
    if (!(await storage.get(name))) {
      try {
        await storage.put(name, bytes);
      } catch (error) {
        // A concurrent retry or a lost response might already have stored the bytes.
        if (!(await storage.get(name))) throw error;
      }
    }
    const stored = await storage.get(name);
    if (!stored || digest(stored) !== digest(bytes))
      throw Error(`Target image has different contents: ${name}`);
  }
  const tx = await client.transaction("write");
  try {
    if ((await targetState(tx)) === "already-imported") {
      await tx.rollback();
      return "already-imported";
    }
    for (const [table, columns] of Object.entries(tables)) {
      const fields = columns.split(" ");
      const sql = `INSERT INTO ${table} (${fields.join(",")}) VALUES (${fields.map(() => "?").join(",")})`;
      // Bound request sizes; keep every batch in the same transaction.
      for (let offset = 0; offset < catalog[table].length; offset += 50) {
        const rows = catalog[table].slice(offset, offset + 50);
        await tx.batch(rows.map((args) => ({ sql, args })));
      }
      const actual = await tx.execute(
        `SELECT ${fields.join(",")} FROM ${table} ORDER BY ${fields.slice(0, 2).join(",")}`,
      );
      if (
        JSON.stringify(
          actual.rows.map((row) => fields.map((field) => row[field])),
        ) !== JSON.stringify(catalog[table])
      )
        throw Error(`Target data differs: ${table}`);
    }
    await tx.execute({
      sql:
        "INSERT INTO settings (key,value) VALUES (?,?),(?,?) " +
        "ON CONFLICT(key) DO UPDATE SET value=excluded.value",
      args: [marker, summary.identity, "seed_complete", "1"],
    });
    await tx.commit();
    return "imported";
  } finally {
    tx.close();
  }
}

async function main() {
  const [directory, flag, ...extra] = process.argv.slice(2);
  if (!directory || (flag && flag !== "--apply") || extra.length)
    throw Error(
      "Usage: node server/catalog-transfer.mjs <backup-directory> [--apply]",
    );
  const data = await readCatalogBackup(resolve(directory));
  if (flag !== "--apply") {
    console.log(JSON.stringify({ mode: "dry-run", ...data.summary }));
    return;
  }
  if (
    !process.env.TURSO_DATABASE_URL?.startsWith("libsql://") ||
    !process.env.TURSO_AUTH_TOKEN
  )
    throw Error("Turso URL and server token are required.");
  const storage = supabaseImages({
    url: process.env.SUPABASE_URL,
    key: process.env.SUPABASE_SECRET_KEY,
    bucket: process.env.SUPABASE_STORAGE_BUCKET,
  });
  const { createClient } = await import("@libsql/client");
  const client = createClient({
    url: process.env.TURSO_DATABASE_URL,
    authToken: process.env.TURSO_AUTH_TOKEN,
  });
  try {
    await Store.open(undefined, {
      seed: false,
      backend: libsqlBackend(client),
    });
    console.log(
      JSON.stringify({
        mode: await transferCatalog(client, storage, data),
        ...data.summary,
      }),
    );
  } finally {
    client.close();
  }
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  main().catch((error) => {
    // Remote driver errors can include connection details.
    console.error(
      error.code || error instanceof TypeError
        ? "Catalog transfer failed."
        : error.message,
    );
    process.exitCode = 1;
  });
}
