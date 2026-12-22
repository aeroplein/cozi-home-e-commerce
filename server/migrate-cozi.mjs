import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Store } from "./store.mjs";
import { validateProduct } from "./validation.mjs";

// Explicit, one-time catalogue replacement. Existing accounts, orders, uploads,
// custom products and historical order snapshots are preserved.
export async function migrateCozi(store) {
  if (
    store.db
      .prepare("SELECT value FROM settings WHERE key=?")
      .get("cozi_catalog_v1")
  )
    return { migrated: false };
  const seed = JSON.parse(
    readFileSync(new URL("./seed/catalog.json", import.meta.url), "utf8"),
  );
  return await store.transaction(async () => {
    const previous = store.db
      .prepare(
        "SELECT COUNT(*) AS count FROM products WHERE id GLOB 'tk-[0-9][0-9]'",
      )
      .get().count;
    store.db
      .prepare(
        "UPDATE products SET status='archived',version=version+1,updated_at=? WHERE id GLOB 'tk-[0-9][0-9]'",
      )
      .run(new Date().toISOString());
    for (const category of seed.categories) {
      if (
        !store.db
          .prepare("SELECT id FROM categories WHERE id=?")
          .get(category.id)
      )
        await store.writeCategory(category);
    }
    const categoryIds = (await store.categories()).map((c) => c.id);
    let added = 0;
    for (const product of seed.products) {
      if (
        store.db.prepare("SELECT id FROM products WHERE id=?").get(product.id)
      )
        continue;
      await store.writeProduct(
        validateProduct(product, categoryIds),
        product.id,
      );
      added++;
    }
    store.db
      .prepare("INSERT INTO settings VALUES (?,?)")
      .run("cozi_catalog_v1", new Date().toISOString());
    return { migrated: true, archived: previous, added };
  });
}

import { resolveSqliteDatabasePath } from "./database.mjs";

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const store = await Store.open(
    resolveSqliteDatabasePath(resolve(process.env.DATA_DIRECTORY || "storage")),
  );
  try {
    console.log(JSON.stringify(await migrateCozi(store)));
  } finally {
    store.close();
  }
}
