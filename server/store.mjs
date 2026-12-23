import {
  database,
  hasColumn,
  renameColumn,
  renameTable,
  sqliteBackend,
} from "./database.mjs";
import { readFileSync } from "node:fs";
import { randomUUID, createHash } from "node:crypto";
import {
  ApiError,
  fail,
  integer,
  languages,
  textFields,
  validateProduct,
  validateCustomer,
} from "./validation.mjs";
import { shippingForSubtotal } from "../shared/shipping.mjs";

export const hash = (value) => createHash("sha256").update(value).digest("hex");
export const SCHEMA_VERSION = 4;
const now = () => new Date().toISOString();
const allName = { tr: "Tüm Ürünler", en: "All Products", de: "Alle Produkte" };

export class Store {
  constructor(backend) {
    this.database = database(backend);
    this.db = backend.raw; // Local maintenance tools and SQLite fixture assertions.
  }

  static async open(
    filename,
    { seed = true, backend = sqliteBackend(filename) } = {},
  ) {
    const store = new Store(backend);
    try {
      await store.initialize(seed);
      return store;
    } catch (error) {
      error.initializationStage = store.initializationStage;
      store.close();
      throw error;
    }
  }

  async initialize(seed) {
    this.initializationStage = "transaction";
    await this.transaction(async () => {
      this.initializationStage = "foreign_keys";
      if (!(await this.database.get("PRAGMA foreign_keys"))?.foreign_keys)
        throw Error("Database foreign keys must be enforced.");
      this.initializationStage = "schema";
      await this.migrate();
      this.initializationStage = "setup";
      await this.database.run(
        "INSERT OR IGNORE INTO admin_access(admin_id) SELECT id FROM admins",
      );
      await this.database.run(
        "DELETE FROM admin_sessions WHERE token_hash NOT IN (SELECT token_hash FROM session_mfa)",
      );
      const seeded = await this.database.get(
        "SELECT value FROM settings WHERE key=?",
        "seed_complete",
      );
      if (seed && !seeded) await this.seed();
    });
  }

  async migrate() {
    this.initializationStage = "schema_version_read";
    const pragmaVersion =
      (await this.database.get("PRAGMA user_version"))?.user_version ?? 0;
    if (pragmaVersion > SCHEMA_VERSION)
      throw Error(`Unsupported database schema version ${pragmaVersion}; supported up to ${SCHEMA_VERSION}.`);
    let currentVersion = pragmaVersion;
    if (this.database.kind === "turso") {
      await this.database.run(
        "CREATE TABLE IF NOT EXISTS cozi_schema_version (id INTEGER PRIMARY KEY CHECK(id=1), version INTEGER NOT NULL CHECK(version>=0))",
      );
      const saved = await this.database.get("SELECT version FROM cozi_schema_version WHERE id=1");
      if (saved) currentVersion = saved.version;
    }
    if (currentVersion > SCHEMA_VERSION)
      throw Error(
        `Unsupported database schema version ${currentVersion}; supported up to ${SCHEMA_VERSION}.`,
      );
    if (currentVersion < SCHEMA_VERSION) {
      this.initializationStage = "schema_upgrade";
      await this.upgradeNames();
      this.initializationStage = "schema_file_read";
      const schema = readFileSync(
        new URL("./schema.sql", import.meta.url),
        "utf8",
      ).replace("PRAGMA foreign_keys = ON;", "");
      this.initializationStage = "schema_script";
      // Execute each schema statement on the active transaction connection.
      // The schema consists of CREATE statements, including complete trigger
      // bodies whose internal semicolons must stay within the statement.
      const statements = schema.trim().split(/;\s*(?=CREATE\s|$)/i).filter(Boolean);
      for (const statement of statements) await this.database.run(statement);
      this.initializationStage = "schema_version_write";
      if (this.database.kind === "turso")
        await this.database.run(
          "INSERT INTO cozi_schema_version(id, version) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET version=excluded.version",
          SCHEMA_VERSION,
        );
      else await this.database.run(`PRAGMA user_version = ${SCHEMA_VERSION}`);
    } else if (this.database.kind === "turso") {
      await this.database.run(
        "INSERT OR IGNORE INTO cozi_schema_version(id, version) VALUES (1, ?)",
        currentVersion,
      );
    }
  }

  // Version 4 renames. Runs before schema.sql so it never creates an empty
  // table beside the old one; each step is skipped once applied.
  async upgradeNames() {
    const db = this.database;
    await renameTable(db, "admin_security", "admin_access");
    await renameTable(db, "session_security", "session_mfa");
    await renameColumn(db, "guest_sessions", "token_hash", "guest_hash");
    await renameColumn(db, "uploads", "path", "url");
    if (await hasColumn(db, "orders", "access_token_hash")) {
      // Guest ownership replaced bearer tokens; nothing reads these anymore.
      await db.run("ALTER TABLE orders DROP COLUMN access_token_hash");
      await db.run("DELETE FROM settings WHERE key=?", "order_secret");
    }
  }

  close() {
    this.database.close();
  }

  async transaction(action) {
    return await this.database.transaction(action);
  }

  health() {
    return this.database.get("SELECT 1 AS ok");
  }

  async firstAdmin() {
    return await this.database.get("SELECT id FROM admins LIMIT 1");
  }

  async adminSession(tokenHash, nowMs) {
    return await this.database.get(
      "SELECT admins.id,admins.email,admin_access.role,admin_access.mfa_secret IS NOT NULL AS mfaEnabled,COALESCE(session_mfa.verified,0) AS mfaVerified FROM admin_sessions JOIN admins ON admins.id=admin_sessions.admin_id JOIN admin_access ON admin_access.admin_id=admins.id LEFT JOIN session_mfa USING(token_hash) WHERE token_hash=? AND expires_at>?",
      tokenHash,
      nowMs,
    );
  }

  async pruneAdminSessions(nowMs) {
    return await this.database.run(
      "DELETE FROM admin_sessions WHERE expires_at<=?",
      nowMs,
    );
  }

  async insertAdminSession(tokenHash, adminId, expiresAt) {
    return await this.database.run(
      "INSERT INTO admin_sessions VALUES (?,?,?)",
      tokenHash,
      adminId,
      expiresAt,
    );
  }

  async insertSessionSecurity(tokenHash, verified) {
    return await this.database.run(
      "INSERT INTO session_mfa(token_hash,verified) VALUES (?,?)",
      tokenHash,
      verified,
    );
  }

  async insertAdmin(id, email, digest, createdAt) {
    return await this.database.run(
      "INSERT INTO admins VALUES (?,?,?,?)",
      id,
      email,
      digest,
      createdAt,
    );
  }

  async insertAdminSecurity(id) {
    return await this.database.run(
      "INSERT INTO admin_access(admin_id) VALUES (?)",
      id,
    );
  }

  async adminByEmail(email) {
    return await this.database.get("SELECT * FROM admins WHERE email=?", email);
  }

  async setAdminPassword(digest, id) {
    return await this.database.run(
      "UPDATE admins SET password_hash=? WHERE id=?",
      digest,
      id,
    );
  }

  async setPendingMfa(encrypted, tokenHash) {
    return await this.database.run(
      "UPDATE session_mfa SET pending_secret=? WHERE token_hash=?",
      encrypted,
      tokenHash,
    );
  }

  async adminSecurity(adminId) {
    return await this.database.get(
      "SELECT * FROM admin_access WHERE admin_id=?",
      adminId,
    );
  }

  async pendingMfa(tokenHash) {
    return await this.database.get(
      "SELECT pending_secret FROM session_mfa WHERE token_hash=?",
      tokenHash,
    );
  }

  async setAdminMfa(encrypted, step, adminId) {
    return await this.database.run(
      "UPDATE admin_access SET mfa_secret=?,last_totp_step=? WHERE admin_id=?",
      encrypted,
      step,
      adminId,
    );
  }

  async deleteUnverifiedSessions(adminId) {
    return await this.database.run(
      "DELETE FROM admin_sessions WHERE admin_id=? AND token_hash IN (SELECT token_hash FROM session_mfa WHERE verified=0)",
      adminId,
    );
  }

  async deleteAdminSession(tokenHash) {
    return await this.database.run(
      "DELETE FROM admin_sessions WHERE token_hash=?",
      tokenHash,
    );
  }

  async insertUpload(id, url, mime, size, adminId, createdAt) {
    return await this.database.run(
      "INSERT INTO uploads VALUES (?,?,?,?,?,?)",
      id,
      url,
      mime,
      size,
      adminId,
      createdAt,
    );
  }

  async uploadById(id) {
    return await this.database.get("SELECT id FROM uploads WHERE id=?", id);
  }

  async auditEvents() {
    return await this.database.all(
      "SELECT * FROM audit_events ORDER BY rowid DESC LIMIT 200",
    );
  }

  async activeGuest(tokenHash, nowMs) {
    return await this.database.get(
      "SELECT guest_hash FROM guest_sessions WHERE guest_hash=? AND expires_at>?",
      tokenHash,
      nowMs,
    );
  }

  async ensureGuestCart(guestHash, updatedAt) {
    return await this.database.run(
      "INSERT OR IGNORE INTO guest_carts (guest_hash, version, import_warnings_json, updated_at) VALUES (?, 1, '[]', ?)",
      guestHash,
      updatedAt,
    );
  }

  async insertGuestSession(guestHash, expiresAt) {
    return await this.database.run(
      "INSERT INTO guest_sessions (guest_hash, expires_at) VALUES (?, ?)",
      guestHash,
      expiresAt,
    );
  }

  async guestOrderIds(guestHash) {
    return await this.database.all(
      "SELECT order_id FROM order_owners WHERE guest_hash=? ORDER BY rowid DESC LIMIT 50",
      guestHash,
    );
  }

  async guestOwnsOrder(orderId, guestHash) {
    return await this.database.get(
      "SELECT order_id FROM order_owners WHERE order_id=? AND guest_hash=?",
      orderId,
      guestHash,
    );
  }

  async audit(actorId, action, targetId, metadata = {}) {
    await this.database.run(
      "INSERT INTO audit_events VALUES (?,?,?,?,?,?)",
      randomUUID(),
      actorId,
      action,
      targetId,
      JSON.stringify(metadata),
      now(),
    );
  }
  async audited(actorId, action, targetId, operation, metadata = {}) {
    return await this.transaction(async () => {
      const result = await operation();
      await this.audit(
        actorId,
        action,
        targetId || result.id || result.orderId,
        typeof metadata === "function" ? metadata(result) : metadata,
      );
      return result;
    });
  }
  async seed() {
    const seed = JSON.parse(
      readFileSync(new URL("./seed/catalog.json", import.meta.url), "utf8"),
    );
    await this.transaction(async () => {
      for (const category of seed.categories)
        await this.writeCategory(category);
      for (const product of seed.products)
        await this.writeProduct(
          validateProduct(
            product,
            seed.categories.map((c) => c.id),
          ),
          product.id,
        );
      await this.database.run(
        "INSERT INTO settings VALUES (?,?)",
        "seed_complete",
        "1",
      );
    });
  }
  async writeCategory(category) {
    await this.database.run(
      "INSERT INTO categories(id,image,created_at) VALUES (?,?,?) ON CONFLICT(id) DO UPDATE SET image=excluded.image",
      category.id,
      category.image,
      now(),
    );
    for (const language of languages)
      await this.database.run(
        "INSERT INTO category_texts VALUES (?,?,?,?) ON CONFLICT(category_id,language) DO UPDATE SET name=excluded.name,description=excluded.description",
        category.id,
        language,
        category.texts[language].name,
        category.texts[language].description,
      );
  }
  async categories() {
    return Promise.all(
      (
        await this.database.all(
          "SELECT * FROM categories ORDER BY created_at,id",
        )
      ).map(async (category) => ({
        id: category.id,
        image: category.image,
        texts: Object.fromEntries(
          (
            await this.database.all(
              "SELECT * FROM category_texts WHERE category_id=?",
              category.id,
            )
          ).map((row) => [
            row.language,
            { name: row.name, description: row.description },
          ]),
        ),
      })),
    );
  }
  async product(id) {
    const row = await this.database.get(
      "SELECT * FROM products WHERE id=?",
      id,
    );
    if (!row) throw new ApiError(404, "NOT_FOUND", "Ürün bulunamadı.");
    const texts = Object.fromEntries(
      (
        await this.database.all(
          "SELECT * FROM product_texts WHERE product_id=?",
          id,
        )
      ).map((row) => [
        row.language,
        {
          name: row.name,
          shortDescription: row.short_description,
          description: row.description,
          dimensions: row.dimensions,
          material: row.material,
          origin: row.origin,
          care: row.care,
          badge: row.badge,
        },
      ]),
    );
    const variants = await Promise.all(
      (
        await this.database.all(
          "SELECT * FROM variants WHERE product_id=? AND archived=0 ORDER BY sort_order,id",
          id,
        )
      ).map(async (variant) => ({
        id: variant.id,
        sku: variant.sku,
        hex: variant.hex,
        stockQuantity: variant.stock_quantity,
        image: variant.image,
        texts: Object.fromEntries(
          (
            await this.database.all(
              "SELECT language,name FROM variant_texts WHERE variant_id=?",
              variant.id,
            )
          ).map((v) => [v.language, v.name]),
        ),
      })),
    );
    return {
      id,
      slug: row.slug,
      category: row.category_id,
      priceInKurus: row.price_kurus,
      originalPriceInKurus: row.original_price_kurus,
      status: row.status,
      isNew: !!row.is_new,
      isCurated: !!row.is_curated,
      version: row.version,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      texts,
      variants,
      images: Object.fromEntries(
        (
          await this.database.all(
            "SELECT role,url FROM product_images WHERE product_id=?",
            id,
          )
        ).map((image) => [image.role, image.url]),
      ),
    };
  }
  async products() {
    return Promise.all(
      (
        await this.database.all(
          "SELECT id FROM products ORDER BY created_at DESC,id",
        )
      ).map(async (row) => await this.product(row.id)),
    );
  }
  async saveProduct(input, id) {
    const valid = validateProduct(
      input,
      (await this.categories()).map((c) => c.id),
    );
    return await this.transaction(async () => {
      if (id) {
        const current = await this.product(id);
        if (input.version !== current.version)
          throw new ApiError(
            409,
            "VERSION_CONFLICT",
            "Ürün veya stok başka bir işlemde değişti. Listeyi yenileyip tekrar deneyin.",
          );
      }
      return await this.writeProduct(valid, id ?? randomUUID(), !!id);
    });
  }
  async writeProduct(product, id, update = false) {
    const stamp = now();
    if (update)
      await this.database.run(
        "UPDATE products SET slug=?,category_id=?,price_kurus=?,original_price_kurus=?,status=?,is_new=?,is_curated=?,version=version+1,updated_at=? WHERE id=?",
        product.slug,
        product.category,
        product.priceInKurus,
        product.originalPriceInKurus,
        product.status,
        +product.isNew,
        +product.isCurated,
        stamp,
        id,
      );
    else
      await this.database.run(
        "INSERT INTO products (id,slug,category_id,price_kurus,original_price_kurus,status,is_new,is_curated,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
        id,
        product.slug,
        product.category,
        product.priceInKurus,
        product.originalPriceInKurus,
        product.status,
        +product.isNew,
        +product.isCurated,
        stamp,
        stamp,
      );
    for (const language of languages) {
      const t = product.texts[language];
      await this.database.run(
        `INSERT INTO product_texts VALUES (?,?,?,?,?,?,?,?,?,?) ON CONFLICT(product_id,language) DO UPDATE SET name=excluded.name,short_description=excluded.short_description,description=excluded.description,dimensions=excluded.dimensions,material=excluded.material,origin=excluded.origin,care=excluded.care,badge=excluded.badge`,
        id,
        language,
        t.name,
        t.shortDescription,
        t.description,
        t.dimensions,
        t.material,
        t.origin,
        t.care,
        t.badge,
      );
    }
    await this.database.run(
      "DELETE FROM product_images WHERE product_id=?",
      id,
    );
    for (const [role, url] of Object.entries(product.images))
      if (url)
        await this.database.run(
          "INSERT INTO product_images VALUES (?,?,?)",
          id,
          role,
          url,
        );
    await this.database.run(
      "UPDATE variants SET archived=1 WHERE product_id=?",
      id,
    );
    for (const variant of product.variants) {
      const variantId = variant.id ?? randomUUID();
      const old = await this.database.get(
        "SELECT * FROM variants WHERE id=?",
        variantId,
      );
      if (old && old.product_id !== id) fail("Varyant başka bir ürüne ait.");
      await this.database.run(
        "INSERT INTO variants VALUES (?,?,?,?,?,?,0,?) ON CONFLICT(id) DO UPDATE SET sku=excluded.sku,hex=excluded.hex,stock_quantity=excluded.stock_quantity,image=excluded.image,archived=0,sort_order=excluded.sort_order",
        variantId,
        id,
        variant.sku,
        variant.hex,
        variant.stockQuantity,
        variant.image,
        variant.sortOrder,
      );
      for (const language of languages)
        await this.database.run(
          "INSERT INTO variant_texts VALUES (?,?,?) ON CONFLICT(variant_id,language) DO UPDATE SET name=excluded.name",
          variantId,
          language,
          variant.texts[language],
        );
      const delta = variant.stockQuantity - (old?.stock_quantity ?? 0);
      if (delta)
        await this.database.run(
          "INSERT INTO stock_movements VALUES (?,?,?,?,?,?)",
          randomUUID(),
          variantId,
          delta,
          update ? "admin_adjustment" : "initial_stock",
          id,
          stamp,
        );
    }
    return await this.product(id);
  }
  /** @returns {import('../src/types.ts').Product} */
  publicProduct(document, dictionary) {
    const key = (field) => `product:${document.id}:${field}`;
    for (const field of textFields)
      dictionary[key(field)] = Object.fromEntries(
        languages.map((language) => [
          language,
          document.texts[language]?.[field] || document.texts.tr[field],
        ]),
      );
    for (const variant of document.variants)
      dictionary[`variant:${variant.id}`] = Object.fromEntries(
        languages.map((language) => [
          language,
          variant.texts[language] || variant.texts.tr,
        ]),
      );
    return {
      id: document.id,
      slug: document.slug,
      category: document.category,
      categoryLabel: `category:${document.category}:name`,
      priceInKurus: document.priceInKurus,
      ...(document.originalPriceInKurus
        ? { originalPriceInKurus: document.originalPriceInKurus }
        : {}),
      name: key("name"),
      shortDescription: key("shortDescription"),
      description: document.texts.tr.description
        ? key("description")
        : key("shortDescription"),
      badge: document.texts.tr.badge ? key("badge") : undefined,
      images: {
        primary: document.images.primary ?? "",
        secondary: document.images.secondary || document.images.primary || "",
        lifestyle: document.images.lifestyle,
      },
      details: Object.fromEntries(
        ["dimensions", "material", "origin", "care"].map((field) => [
          field,
          key(field),
        ]),
      ),
      colors: document.variants.map((v) => ({
        id: v.id,
        sku: v.sku,
        name: `variant:${v.id}`,
        canonicalName: v.texts.tr,
        hex: v.hex,
        stockQuantity: v.stockQuantity,
        inStock: v.stockQuantity > 0,
        image: v.image || undefined,
      })),
      inStock: document.variants.some((v) => v.stockQuantity > 0),
      isNew: document.isNew,
      isCurated: document.isCurated,
    };
  }
  /** @returns {import('../src/types.ts').CatalogData} */
  async catalog() {
    const dictionary = {};
    const documents = (await this.products()).filter(
      (product) => product.status === "active",
    );
    const categories = (await this.categories()).map((category) => {
      for (const field of ["name", "description"])
        dictionary[`category:${category.id}:${field}`] = Object.fromEntries(
          languages.map((language) => [
            language,
            category.texts[language]?.[field] || category.texts.tr[field],
          ]),
        );
      return {
        slug: category.id,
        name: `category:${category.id}:name`,
        description: `category:${category.id}:description`,
        image: category.image,
        count: documents.filter((product) => product.category === category.id)
          .length,
      };
    });
    return {
      products: documents.map((product) =>
        this.publicProduct(product, dictionary),
      ),
      categories: [
        {
          slug: "all",
          name: "Tüm Ürünler",
          description: "",
          image: "",
          count: documents.length,
        },
        ...categories,
      ],
      translations: dictionary,
    };
  }
  async pruneExpiredGuestData(nowMs = Date.now()) {
    await this.database.run(
      "DELETE FROM guest_carts WHERE guest_hash IN (SELECT guest_hash FROM guest_sessions WHERE expires_at<=?)",
      nowMs,
    );
    await this.database.run(
      "DELETE FROM cart_imports WHERE guest_hash IN (SELECT guest_hash FROM guest_sessions WHERE expires_at<=?)",
      nowMs,
    );
    await this.database.run(
      "DELETE FROM guest_sessions WHERE expires_at<=? AND guest_hash NOT IN (SELECT guest_hash FROM order_owners)",
      nowMs,
    );
  }
  async createGuestSession(tokenHash, expiresAt) {
    return await this.transaction(async () => {
      const stamp = now();
      await this.pruneExpiredGuestData();
      await this.database.run(
        "INSERT INTO guest_sessions (guest_hash, expires_at) VALUES (?, ?)",
        tokenHash,
        expiresAt,
      );
      await this.database.run(
        "INSERT INTO guest_carts (guest_hash, version, import_warnings_json, updated_at) VALUES (?, 1, '[]', ?)",
        tokenHash,
        stamp,
      );
      return await this.cart(tokenHash);
    });
  }
  async logoutGuest(guestHash) {
    if (!guestHash) return;
    await this.transaction(async () => {
      await this.database.run(
        "UPDATE guest_sessions SET expires_at=0 WHERE guest_hash=?",
        guestHash,
      );
      await this.database.run(
        "DELETE FROM guest_carts WHERE guest_hash=?",
        guestHash,
      );
      await this.database.run(
        "DELETE FROM cart_imports WHERE guest_hash=?",
        guestHash,
      );
    });
  }
  async cart(guestHash) {
    const empty = (hasSession = false, version = 0, importWarnings = []) => ({
      hasSession,
      version,
      items: [],
      subtotalInKurus: 0,
      shippingInKurus: 0,
      totalInKurus: 0,
      importWarnings,
      translations: {},
    });
    if (!guestHash) return empty(false, 0, []);
    const activeSession = await this.database.get(
      "SELECT guest_hash FROM guest_sessions WHERE guest_hash=? AND expires_at>?",
      guestHash,
      Date.now(),
    );
    if (!activeSession) return empty(false, 0, []);
    const cartRow = await this.database.get(
      "SELECT version, import_warnings_json FROM guest_carts WHERE guest_hash=?",
      guestHash,
    );
    if (!cartRow) return empty(true, 0, []);
    let importWarnings = [];
    try {
      const parsed = JSON.parse(cartRow.import_warnings_json || "[]");
      if (Array.isArray(parsed)) importWarnings = parsed;
    } catch {}
    const rows = await this.database.all(
      "SELECT variant_id, quantity FROM cart_items WHERE guest_hash=? ORDER BY rowid",
      guestHash,
    );
    if (!rows.length) return empty(true, cartRow.version, importWarnings);
    const dictionary = {};
    for (const category of await this.categories())
      for (const field of ["name", "description"])
        dictionary[`category:${category.id}:${field}`] = Object.fromEntries(
          languages.map((language) => [
            language,
            category.texts[language]?.[field] || category.texts.tr[field],
          ]),
        );
    const items = [];
    let subtotalInKurus = 0;
    for (const row of rows) {
      const variantRow = await this.database.get(
        "SELECT * FROM variants WHERE id=?",
        row.variant_id,
      );
      if (!variantRow) continue;
      const productDoc = await this.product(variantRow.product_id);
      const publicProduct = this.publicProduct(productDoc, dictionary);
      const variantTexts = Object.fromEntries(
        (
          await this.database.all(
            "SELECT language, name FROM variant_texts WHERE variant_id=?",
            variantRow.id,
          )
        ).map((t) => [t.language, t.name]),
      );
      dictionary[`variant:${variantRow.id}`] = Object.fromEntries(
        languages.map((language) => [
          language,
          variantTexts[language] || variantTexts.tr || variantRow.sku,
        ]),
      );
      if (!publicProduct.colors.some((c) => c.id === variantRow.id)) {
        publicProduct.colors.push({
          id: variantRow.id,
          sku: variantRow.sku,
          name: `variant:${variantRow.id}`,
          canonicalName: variantTexts.tr || variantRow.sku,
          hex: variantRow.hex,
          stockQuantity: variantRow.stock_quantity,
          inStock: false,
          image: variantRow.image || undefined,
        });
      }
      let availability = "available";
      let availableStock = variantRow.stock_quantity;
      if (productDoc.status !== "active" || variantRow.archived) {
        availability = "unavailable";
        availableStock = 0;
      } else if (variantRow.stock_quantity <= 0) {
        availability = "out_of_stock";
        availableStock = 0;
      } else if (row.quantity > variantRow.stock_quantity) {
        availability = "quantity_exceeds_stock";
      }
      subtotalInKurus += publicProduct.priceInKurus * row.quantity;
      items.push({
        variantId: variantRow.id,
        product: publicProduct,
        selectedColor: `variant:${variantRow.id}`,
        quantity: row.quantity,
        availability,
        availableStock,
      });
    }
    const shippingInKurus = items.length
      ? shippingForSubtotal(subtotalInKurus)
      : 0;
    return {
      hasSession: true,
      version: cartRow.version,
      items,
      subtotalInKurus,
      shippingInKurus,
      totalInKurus: subtotalInKurus + shippingInKurus,
      importWarnings,
      translations: dictionary,
    };
  }
  async assertCartVersion(guestHash, expectedVersion) {
    if (guestHash && !(await this.activeGuest(guestHash, Date.now())))
      throw new ApiError(
        401,
        "GUEST_SESSION_REQUIRED",
        "Sepet oturumunuz sona erdi.",
      );
    const cartRow = guestHash
      ? await this.database.get(
          "SELECT version FROM guest_carts WHERE guest_hash=?",
          guestHash,
        )
      : null;
    const actualVersion = cartRow?.version ?? 0;
    if (actualVersion !== expectedVersion)
      throw new ApiError(
        409,
        "CART_CONFLICT",
        "Sepetiniz başka bir işlemde güncellendi. Güncel sepet yüklendi.",
        undefined,
        { cart: await this.cart(guestHash) },
      );
    return cartRow;
  }
  async addCartItem(guestHash, input, ensureSessionFn) {
    if (!input || typeof input !== "object" || Array.isArray(input))
      fail("Geçerli sepet bilgisi gönderin.");
    const variantId =
      typeof input.variantId === "string" && input.variantId.trim()
        ? input.variantId.trim()
        : fail("Varyant kimliği gerekli.");
    const quantity = integer(input.quantity, "Adet", 1, 99);
    const expectedVersion = integer(input.expectedVersion, "Sepet sürümü", 0);
    return await this.transaction(async () => {
      let activeHash = guestHash;
      if (!activeHash) {
        if (expectedVersion !== 0)
          throw new ApiError(
            409,
            "CART_CONFLICT",
            "Sepet oturumunuz yenilendi. Güncel sepet yüklendi.",
            undefined,
            { cart: await this.cart(null) },
          );
      } else {
        await this.assertCartVersion(activeHash, expectedVersion);
      }
      const variantRow = await this.database.get(
        "SELECT * FROM variants WHERE id=? AND archived=0",
        variantId,
      );
      if (!variantRow)
        throw new ApiError(
          409,
          "PRODUCT_UNAVAILABLE",
          "Seçilen ürün veya varyant satışta değil.",
        );
      const productDoc = await this.product(variantRow.product_id);
      if (productDoc.status !== "active")
        throw new ApiError(
          409,
          "PRODUCT_UNAVAILABLE",
          "Seçilen ürün artık satışta değil.",
        );
      if (variantRow.stock_quantity < 1)
        throw new ApiError(
          409,
          "INSUFFICIENT_STOCK",
          "Seçilen ürün veya varyant stokta yok.",
        );
      const stamp = now();
      let createdCart = false;
      if (!activeHash) {
        if (!ensureSessionFn)
          throw new ApiError(
            401,
            "GUEST_SESSION_REQUIRED",
            "Sepet oturumu gerekli.",
          );
        activeHash = await ensureSessionFn();
        await this.pruneExpiredGuestData();
        await this.database.run(
          "INSERT INTO guest_carts (guest_hash, version, import_warnings_json, updated_at) VALUES (?, 1, '[]', ?)",
          activeHash,
          stamp,
        );
        createdCart = true;
      } else if (
        !(await this.database.get(
          "SELECT guest_hash FROM guest_carts WHERE guest_hash=?",
          activeHash,
        ))
      ) {
        await this.database.run(
          "INSERT INTO guest_carts (guest_hash, version, import_warnings_json, updated_at) VALUES (?, 1, '[]', ?)",
          activeHash,
          stamp,
        );
        createdCart = true;
      }
      const existing = await this.database.get(
        "SELECT quantity FROM cart_items WHERE guest_hash=? AND variant_id=?",
        activeHash,
        variantId,
      );
      if (!existing) {
        const count = (
          await this.database.get(
            "SELECT count(*) AS n FROM cart_items WHERE guest_hash=?",
            activeHash,
          )
        ).n;
        if (count >= 50)
          fail("Sepete en fazla 50 farklı ürün kalemi eklenebilir.");
      }
      const nextQty = (existing?.quantity ?? 0) + quantity;
      if (nextQty > Math.min(variantRow.stock_quantity, 99))
        throw new ApiError(
          409,
          "INSUFFICIENT_STOCK",
          "Seçilen adet için yeterli stok yok.",
          undefined,
          {
            cart: createdCart
              ? await this.cart(null)
              : await this.cart(activeHash),
          },
        );
      await this.database.run(
        "INSERT INTO cart_items (guest_hash, variant_id, quantity, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(guest_hash, variant_id) DO UPDATE SET quantity=excluded.quantity, updated_at=excluded.updated_at",
        activeHash,
        variantId,
        nextQty,
        stamp,
      );
      if (!createdCart)
        await this.database.run(
          "UPDATE guest_carts SET version=version+1, updated_at=? WHERE guest_hash=?",
          stamp,
          activeHash,
        );
      return await this.cart(activeHash);
    });
  }
  async updateCartItem(guestHash, variantId, input) {
    if (!input || typeof input !== "object" || Array.isArray(input))
      fail("Geçerli sepet bilgisi gönderin.");
    const quantity = integer(input.quantity, "Adet", 0, 99);
    const expectedVersion = integer(input.expectedVersion, "Sepet sürümü", 1);
    return await this.transaction(async () => {
      await this.assertCartVersion(guestHash, expectedVersion);
      const stamp = now();
      if (quantity === 0) {
        await this.database.run(
          "DELETE FROM cart_items WHERE guest_hash=? AND variant_id=?",
          guestHash,
          variantId,
        );
      } else {
        const existing = await this.database.get(
          "SELECT quantity FROM cart_items WHERE guest_hash=? AND variant_id=?",
          guestHash,
          variantId,
        );
        if (!existing)
          throw new ApiError(404, "NOT_FOUND", "Sepet kalemi bulunamadı.");
        const variantRow = await this.database.get(
          "SELECT * FROM variants WHERE id=? AND archived=0",
          variantId,
        );
        if (!variantRow)
          throw new ApiError(
            409,
            "PRODUCT_UNAVAILABLE",
            "Seçilen ürün veya varyant satışta değil.",
            undefined,
            { cart: await this.cart(guestHash) },
          );
        const productDoc = await this.product(variantRow.product_id);
        if (productDoc.status !== "active")
          throw new ApiError(
            409,
            "PRODUCT_UNAVAILABLE",
            "Seçilen ürün artık satışta değil.",
            undefined,
            { cart: await this.cart(guestHash) },
          );
        if (quantity > Math.min(variantRow.stock_quantity, 99))
          throw new ApiError(
            409,
            "INSUFFICIENT_STOCK",
            "Seçilen adet için yeterli stok yok.",
            undefined,
            { cart: await this.cart(guestHash) },
          );
        await this.database.run(
          "UPDATE cart_items SET quantity=?, updated_at=? WHERE guest_hash=? AND variant_id=?",
          quantity,
          stamp,
          guestHash,
          variantId,
        );
      }
      await this.database.run(
        "UPDATE guest_carts SET version=version+1, updated_at=? WHERE guest_hash=?",
        stamp,
        guestHash,
      );
      return await this.cart(guestHash);
    });
  }
  async removeCartItem(guestHash, variantId, input) {
    if (!input || typeof input !== "object" || Array.isArray(input))
      fail("Geçerli sepet bilgisi gönderin.");
    const expectedVersion = integer(input.expectedVersion, "Sepet sürümü", 1);
    return await this.transaction(async () => {
      await this.assertCartVersion(guestHash, expectedVersion);
      const stamp = now();
      await this.database.run(
        "DELETE FROM cart_items WHERE guest_hash=? AND variant_id=?",
        guestHash,
        variantId,
      );
      await this.database.run(
        "UPDATE guest_carts SET version=version+1, updated_at=? WHERE guest_hash=?",
        stamp,
        guestHash,
      );
      return await this.cart(guestHash);
    });
  }
  async clearCart(guestHash, input) {
    if (!input || typeof input !== "object" || Array.isArray(input))
      fail("Geçerli sepet bilgisi gönderin.");
    const expectedVersion = integer(input.expectedVersion, "Sepet sürümü", 1);
    return await this.transaction(async () => {
      await this.assertCartVersion(guestHash, expectedVersion);
      const stamp = now();
      await this.database.run(
        "DELETE FROM cart_items WHERE guest_hash=?",
        guestHash,
      );
      await this.database.run(
        "UPDATE guest_carts SET version=version+1, updated_at=? WHERE guest_hash=?",
        stamp,
        guestHash,
      );
      return await this.cart(guestHash);
    });
  }
  async clearImportWarnings(guestHash, input) {
    if (!input || typeof input !== "object" || Array.isArray(input))
      fail("Geçerli sepet bilgisi gönderin.");
    const expectedVersion = integer(input.expectedVersion, "Sepet sürümü", 1);
    return await this.transaction(async () => {
      await this.assertCartVersion(guestHash, expectedVersion);
      const stamp = now();
      await this.database.run(
        "UPDATE guest_carts SET import_warnings_json='[]', version=version+1, updated_at=? WHERE guest_hash=?",
        stamp,
        guestHash,
      );
      return await this.cart(guestHash);
    });
  }
  async importCartItems(guestHash, input, idempotencyKey) {
    if (!guestHash)
      throw new ApiError(
        401,
        "GUEST_SESSION_REQUIRED",
        "Aktarım için önce sepet oturumu başlatılmalıdır.",
      );
    if (!/^[a-f0-9-]{36}$/i.test(idempotencyKey ?? ""))
      fail("Geçerli işlem anahtarı gerekli.");
    if (!input || typeof input !== "object" || Array.isArray(input))
      fail("Geçerli aktarım bilgisi gönderin.");
    const expectedVersion = integer(input.expectedVersion, "Sepet sürümü", 0);
    if (!Array.isArray(input.items) || input.items.length > 50)
      fail("Aktarım için 0–50 arası sepet kalemi gönderin.");
    const normalized = input.items
      .filter(
        (item) => item && typeof item === "object" && !Array.isArray(item),
      )
      .map((item) => ({
        productId:
          typeof item.productId === "string"
            ? item.productId.trim().slice(0, 100)
            : "",
        variantId:
          typeof item.variantId === "string"
            ? item.variantId.trim().slice(0, 100)
            : "",
        selectedColor:
          typeof item.selectedColor === "string"
            ? item.selectedColor.trim().slice(0, 150)
            : "",
        quantity: Number.isInteger(item.quantity) ? item.quantity : 0,
      }));
    // Expected version is intentionally excluded from requestHash so a retry after
    // response loss (when the server cart version already incremented) replays cleanly.
    const requestHash = hash(JSON.stringify(normalized));
    return await this.transaction(async () => {
      const existingImport = await this.database.get(
        "SELECT * FROM cart_imports WHERE idempotency_key=?",
        idempotencyKey,
      );
      if (existingImport) {
        if (
          existingImport.guest_hash !== guestHash ||
          existingImport.request_hash !== requestHash
        )
          throw new ApiError(
            409,
            "IDEMPOTENCY_CONFLICT",
            "Bu aktarım anahtarı farklı bir işlemde kullanıldı.",
          );
        const saved = JSON.parse(existingImport.result_json);
        return {
          ...saved,
          cart: await this.cart(guestHash),
        };
      }
      await this.assertCartVersion(guestHash, expectedVersion);
      const stamp = now();
      if (
        !(await this.database.get(
          "SELECT guest_hash FROM guest_carts WHERE guest_hash=?",
          guestHash,
        ))
      ) {
        await this.database.run(
          "INSERT INTO guest_carts (guest_hash, version, import_warnings_json, updated_at) VALUES (?, 1, '[]', ?)",
          guestHash,
          stamp,
        );
      }
      const existingCartRow = await this.database.get(
        "SELECT import_warnings_json FROM guest_carts WHERE guest_hash=?",
        guestHash,
      );
      let priorWarnings = [];
      try {
        const parsed = JSON.parse(
          existingCartRow?.import_warnings_json || "[]",
        );
        if (Array.isArray(parsed)) priorWarnings = parsed;
      } catch {}
      const warnings = [];
      let importedCount = 0;
      for (const entry of normalized) {
        if (entry.quantity < 1 || entry.quantity > 99) {
          warnings.push({
            productId: entry.productId,
            variantId: entry.variantId,
            label: entry.selectedColor || entry.productId || "Ürün",
            reason: "invalid_quantity",
            requestedQuantity: entry.quantity,
            appliedQuantity: 0,
          });
          continue;
        }
        let variantRow = entry.variantId
          ? await this.database.get(
              "SELECT * FROM variants WHERE id=? AND archived=0",
              entry.variantId,
            )
          : null;
        if (!variantRow && entry.productId) {
          const candidates = await this.database.all(
            "SELECT v.*, vt.name AS tr_name FROM variants v LEFT JOIN variant_texts vt ON vt.variant_id=v.id AND vt.language='tr' WHERE v.product_id=? AND v.archived=0",
            entry.productId,
          );
          variantRow =
            candidates.find(
              (c) =>
                `variant:${c.id}` === entry.selectedColor ||
                c.tr_name === entry.selectedColor,
            ) || null;
        }
        if (!variantRow) {
          warnings.push({
            productId: entry.productId,
            variantId: entry.variantId,
            label: entry.selectedColor || entry.productId || "Ürün",
            reason: "unavailable",
            requestedQuantity: entry.quantity,
            appliedQuantity: 0,
          });
          continue;
        }
        const productDoc = await this.product(variantRow.product_id);
        const variantTr =
          (
            await this.database.get(
              "SELECT name FROM variant_texts WHERE variant_id=? AND language='tr'",
              variantRow.id,
            )
          )?.name || variantRow.sku;
        const label = `${productDoc.texts.tr.name} (${variantTr})`;
        if (productDoc.status !== "active") {
          warnings.push({
            productId: productDoc.id,
            variantId: variantRow.id,
            label,
            reason: "unavailable",
            requestedQuantity: entry.quantity,
            appliedQuantity: 0,
          });
          continue;
        }
        if (variantRow.stock_quantity < 1) {
          warnings.push({
            productId: productDoc.id,
            variantId: variantRow.id,
            label,
            reason: "out_of_stock",
            requestedQuantity: entry.quantity,
            appliedQuantity: 0,
          });
          continue;
        }
        const existingItem = await this.database.get(
          "SELECT quantity FROM cart_items WHERE guest_hash=? AND variant_id=?",
          guestHash,
          variantRow.id,
        );
        if (!existingItem) {
          const count = (
            await this.database.get(
              "SELECT count(*) AS n FROM cart_items WHERE guest_hash=?",
              guestHash,
            )
          ).n;
          if (count >= 50) {
            warnings.push({
              productId: productDoc.id,
              variantId: variantRow.id,
              label,
              reason: "cart_limit",
              requestedQuantity: entry.quantity,
              appliedQuantity: 0,
            });
            continue;
          }
        }
        const maxAllowed = Math.min(variantRow.stock_quantity, 99);
        const currentQty = existingItem?.quantity ?? 0;
        const targetQty = Math.min(currentQty + entry.quantity, maxAllowed);
        const addedQty = targetQty - currentQty;
        if (addedQty < entry.quantity) {
          warnings.push({
            productId: productDoc.id,
            variantId: variantRow.id,
            label,
            reason: "quantity_adjusted",
            requestedQuantity: entry.quantity,
            appliedQuantity: addedQty,
          });
        }
        if (addedQty > 0) {
          await this.database.run(
            "INSERT INTO cart_items (guest_hash, variant_id, quantity, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(guest_hash, variant_id) DO UPDATE SET quantity=excluded.quantity, updated_at=excluded.updated_at",
            guestHash,
            variantRow.id,
            targetQty,
            stamp,
          );
          importedCount++;
        }
      }
      const mergedWarnings = [...priorWarnings, ...warnings].slice(-50);
      await this.database.run(
        "UPDATE guest_carts SET version=version+1, import_warnings_json=?, updated_at=? WHERE guest_hash=?",
        JSON.stringify(mergedWarnings),
        stamp,
        guestHash,
      );
      const summary = { importedCount, warnings };
      await this.database.run(
        "INSERT INTO cart_imports (idempotency_key, guest_hash, request_hash, result_json, created_at) VALUES (?, ?, ?, ?, ?)",
        idempotencyKey,
        guestHash,
        requestHash,
        JSON.stringify(summary),
        stamp,
      );
      return {
        ...summary,
        cart: await this.cart(guestHash),
      };
    });
  }
  async createOrder(input, idempotencyKey, guestHash = null) {
    if (!input || typeof input !== "object" || Array.isArray(input))
      fail("Geçerli sipariş bilgisi gerekli.");
    if ("items" in input && input.items !== undefined)
      fail("Sipariş yalnızca sunucudaki sepetten oluşturulabilir.");
    if (!/^[a-f0-9-]{36}$/i.test(idempotencyKey ?? ""))
      fail("Geçerli işlem anahtarı gerekli.");
    if (!guestHash)
      throw new ApiError(
        400,
        "EMPTY_CART",
        "Sepetiniz boş. Sipariş oluşturmak için ürün ekleyin.",
      );
    const customer = validateCustomer(input.customer);
    const cartVersion = integer(input.cartVersion, "Sepet sürümü", 1);
    if (
      !input.expectedPrices ||
      typeof input.expectedPrices !== "object" ||
      Array.isArray(input.expectedPrices)
    )
      fail("Güncel ürün fiyatları onayı gerekli.");
    const expectedPriceEntries = Object.entries(input.expectedPrices)
      .map(([variantId, price]) => [
        String(variantId),
        integer(price, "Beklenen birim fiyat", 1),
      ])
      .sort(([a], [b]) => a.localeCompare(b));
    if (expectedPriceEntries.length < 1 || expectedPriceEntries.length > 50)
      fail("Sepete 1–50 ürün kalemi ekleyin.");
    const expectedPrices = Object.fromEntries(expectedPriceEntries);
    if (
      !input.expectedTotals ||
      typeof input.expectedTotals !== "object" ||
      Array.isArray(input.expectedTotals)
    )
      fail("Sipariş toplam tutar onayı gerekli.");
    const expectedTotals = {
      subtotalInKurus: integer(
        input.expectedTotals.subtotalInKurus,
        "Ara toplam",
        1,
      ),
      shippingInKurus: integer(
        input.expectedTotals.shippingInKurus,
        "Kargo ücreti",
        0,
      ),
      totalInKurus: integer(
        input.expectedTotals.totalInKurus,
        "Genel toplam",
        1,
      ),
    };
    const requestHash = hash(
      JSON.stringify({
        customer,
        cartVersion,
        expectedPrices: expectedPriceEntries,
        expectedTotals,
      }),
    );
    return await this.transaction(async () => {
      const existing = await this.database.get(
        "SELECT * FROM orders WHERE idempotency_key=?",
        idempotencyKey,
      );
      if (existing) {
        const owner = await this.database.get(
          "SELECT guest_hash FROM order_owners WHERE order_id=?",
          existing.id,
        );
        if ((owner?.guest_hash ?? null) !== guestHash)
          throw new ApiError(
            409,
            "IDEMPOTENCY_CONFLICT",
            "Bu işlem anahtarı kullanılamıyor.",
          );
        if (existing.request_hash !== requestHash)
          throw new ApiError(
            409,
            "IDEMPOTENCY_CONFLICT",
            "Bu işlem anahtarı farklı bir siparişte kullanıldı.",
          );
        return await this.order(existing.id);
      }
      await this.assertCartVersion(guestHash, cartVersion);
      const cartRows = await this.database.all(
        "SELECT variant_id, quantity FROM cart_items WHERE guest_hash=? ORDER BY rowid",
        guestHash,
      );
      if (cartRows.length < 1 || cartRows.length > 50)
        throw new ApiError(
          400,
          "EMPTY_CART",
          "Sepetiniz boş. Sipariş oluşturmak için ürün ekleyin.",
        );
      const dictionary = {},
        snapshots = [];
      let subtotal = 0;
      for (const row of cartRows) {
        const variantRow = await this.database.get(
          "SELECT * FROM variants WHERE id=? AND archived=0",
          row.variant_id,
        );
        if (!variantRow)
          throw new ApiError(
            409,
            "PRODUCT_UNAVAILABLE",
            "Sepetteki ürün veya varyant artık satışta değil.",
            undefined,
            { cart: await this.cart(guestHash) },
          );
        const product = await this.product(variantRow.product_id);
        const variant = product.variants.find((v) => v.id === row.variant_id);
        if (product.status !== "active" || !variant)
          throw new ApiError(
            409,
            "PRODUCT_UNAVAILABLE",
            "Sepetteki ürün veya varyant artık satışta değil.",
            undefined,
            { cart: await this.cart(guestHash) },
          );
        if (expectedPrices[row.variant_id] !== product.priceInKurus)
          throw new ApiError(
            409,
            "PRICE_CHANGED",
            "Ürün fiyatı değişti. Güncel tutarı inceleyip tekrar onaylayın.",
            undefined,
            { cart: await this.cart(guestHash) },
          );
        if (variant.stockQuantity < row.quantity)
          throw new ApiError(
            409,
            "INSUFFICIENT_STOCK",
            "Seçilen adet için yeterli stok yok.",
            undefined,
            { cart: await this.cart(guestHash) },
          );
        subtotal += product.priceInKurus * row.quantity;
        snapshots.push({
          item: {
            productId: product.id,
            variantId: row.variant_id,
            quantity: row.quantity,
          },
          product: this.publicProduct(product, dictionary),
        });
      }
      const shipping = shippingForSubtotal(subtotal);
      const total = subtotal + shipping;
      if (
        subtotal !== expectedTotals.subtotalInKurus ||
        shipping !== expectedTotals.shippingInKurus ||
        total !== expectedTotals.totalInKurus
      )
        throw new ApiError(
          409,
          "TOTAL_CHANGED",
          "Sipariş veya kargo tutarı güncellendi. Yeni toplamı kontrol edip tekrar onaylayın.",
          undefined,
          { cart: await this.cart(guestHash) },
        );
      for (const category of await this.categories())
        for (const field of ["name", "description"])
          dictionary[`category:${category.id}:${field}`] = Object.fromEntries(
            languages.map((language) => [
              language,
              category.texts[language]?.[field] || category.texts.tr[field],
            ]),
          );
      const id = randomUUID(),
        date = now(),
        delivery = new Date(Date.now() + 3 * 86400000).toISOString();
      await this.database.run(
        "INSERT INTO orders VALUES (?,?,?,?,?,?,?,?,?,?,?)",
        id,
        idempotencyKey,
        requestHash,
        "preparing",
        customer.paymentMethod,
        JSON.stringify(customer),
        subtotal,
        shipping,
        total,
        date,
        delivery,
      );
      await this.database.run(
        "INSERT INTO order_owners VALUES (?,?)",
        id,
        guestHash,
      );
      for (const { item, product } of snapshots) {
        await this.database.run(
          "INSERT INTO order_items VALUES (?,?,?,?,?,?)",
          randomUUID(),
          id,
          item.variantId,
          item.quantity,
          product.priceInKurus,
          JSON.stringify({
            product,
            selectedColor: `variant:${item.variantId}`,
            variantId: item.variantId,
            quantity: item.quantity,
            translations: dictionary,
          }),
        );
        const result = await this.database.run(
          "UPDATE variants SET stock_quantity=stock_quantity-? WHERE id=? AND stock_quantity>=?",
          item.quantity,
          item.variantId,
          item.quantity,
        );
        if (result.changes !== 1)
          throw new ApiError(
            409,
            "INSUFFICIENT_STOCK",
            "Stok başka bir siparişte değişti.",
          );
        await this.database.run(
          "INSERT INTO stock_movements VALUES (?,?,?,?,?,?)",
          randomUUID(),
          item.variantId,
          -item.quantity,
          "order",
          id,
          date,
        );
        await this.database.run(
          "UPDATE products SET version=version+1,updated_at=? WHERE id=?",
          date,
          item.productId,
        );
      }
      await this.database.run(
        "INSERT INTO payment_attempts VALUES (?,?,?,?,?,?,?,?)",
        randomUUID(),
        id,
        total,
        "TRY",
        customer.paymentMethod,
        customer.paymentMethod === "card_demo"
          ? "succeeded_simulated"
          : "pending_on_delivery",
        1,
        date,
      );
      // Clear the server cart ONLY when a new order is created in this transaction.
      await this.database.run(
        "DELETE FROM cart_items WHERE guest_hash=?",
        guestHash,
      );
      await this.database.run(
        "UPDATE guest_carts SET version=version+1, updated_at=? WHERE guest_hash=?",
        date,
        guestHash,
      );
      return await this.order(id);
    });
  }
  async order(id) {
    const row = await this.database.get("SELECT * FROM orders WHERE id=?", id);
    if (!row) throw new ApiError(404, "NOT_FOUND", "Sipariş bulunamadı.");
    const snapshots = (
      await this.database.all(
        "SELECT snapshot_json FROM order_items WHERE order_id=? ORDER BY rowid",
        id,
      )
    ).map((item) => JSON.parse(item.snapshot_json));
    return {
      orderId: row.id,
      status: row.status,
      date: row.created_at,
      estimatedDelivery: row.estimated_delivery,
      subtotalInKurus: row.subtotal_kurus,
      shippingInKurus: row.shipping_kurus,
      totalInKurus: row.total_kurus,
      customer: JSON.parse(row.customer_json),
      items: snapshots.map(({ translations, ...item }) => item),
      translations: Object.assign(
        {},
        ...snapshots.map((snapshot) => snapshot.translations),
      ),
    };
  }
  async orders() {
    return Promise.all(
      (
        await this.database.all(
          "SELECT id FROM orders ORDER BY created_at DESC LIMIT 200",
        )
      ).map(async (row) => await this.order(row.id)),
    );
  }
  async updateOrderStatus(id, status) {
    return await this.transaction(async () => {
      const order = await this.order(id);
      const next = {
        preparing: ["shipped", "cancelled"],
        shipped: ["delivered"],
        delivered: [],
        cancelled: [],
      };
      if (!next[order.status]?.includes(status))
        fail("Bu sipariş durumuna geçiş yapılamaz.");
      if (status === "cancelled")
        for (const item of order.items) {
          await this.database.run(
            "UPDATE variants SET stock_quantity=stock_quantity+? WHERE id=?",
            item.quantity,
            item.variantId,
          );
          await this.database.run(
            "INSERT INTO stock_movements VALUES (?,?,?,?,?,?)",
            randomUUID(),
            item.variantId,
            item.quantity,
            "order_cancelled",
            id,
            now(),
          );
          await this.database.run(
            "UPDATE products SET version=version+1,updated_at=? WHERE id=?",
            now(),
            item.product.id,
          );
        }
      await this.database.run(
        "UPDATE orders SET status=? WHERE id=?",
        status,
        id,
      );
      if (status === "cancelled")
        await this.database.run(
          "UPDATE payment_attempts SET status='cancelled_simulated' WHERE order_id=?",
          id,
        );
      return await this.order(id);
    });
  }
}
