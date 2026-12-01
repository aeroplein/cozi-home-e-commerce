import { DatabaseSync } from "node:sqlite";
import { readFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { randomUUID, randomBytes, createHash, createHmac } from "node:crypto";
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
export const SCHEMA_VERSION = 3;
const now = () => new Date().toISOString();
const allName = { tr: "Tüm Seçki", en: "All Products", de: "Alle Produkte" };

export class Store {
  constructor(filename, { seed = true } = {}) {
    if (filename !== ":memory:")
      mkdirSync(dirname(filename), { recursive: true });
    this.db = new DatabaseSync(filename);
    try {
      this.db.exec(
        "PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL;",
      );
      this.transactionDepth = 0;
      this.migrate();
      this.db.exec(
        "INSERT OR IGNORE INTO admin_security(admin_id) SELECT id FROM admins",
      );
      this.db.exec(
        "DELETE FROM admin_sessions WHERE token_hash NOT IN (SELECT token_hash FROM session_security)",
      );
      if (
        !this.db
          .prepare("SELECT value FROM settings WHERE key=?")
          .get("order_secret")
      )
        this.db
          .prepare("INSERT INTO settings VALUES (?,?)")
          .run("order_secret", randomBytes(32).toString("hex"));
      if (
        seed &&
        !this.db
          .prepare("SELECT value FROM settings WHERE key=?")
          .get("seed_complete")
      )
        this.seed();
    } catch (error) {
      this.db.close();
      throw error;
    }
  }
  migrate() {
    const currentVersion =
      this.db.prepare("PRAGMA user_version").get()?.user_version ?? 0;
    if (currentVersion > SCHEMA_VERSION)
      throw new Error(
        `Unsupported database schema version ${currentVersion}; supported up to ${SCHEMA_VERSION}.`,
      );
    if (currentVersion < SCHEMA_VERSION) {
      this.transaction(() => {
        this.db.exec(
          readFileSync(new URL("./schema.sql", import.meta.url), "utf8"),
        );
        this.db.exec(`PRAGMA user_version = ${SCHEMA_VERSION}`);
      });
    }
  }
  close() {
    this.db.close();
  }
  transaction(action) {
    const depth = this.transactionDepth++;
    const savepoint = `nested_${depth}`;
    try {
      this.db.exec(depth ? `SAVEPOINT ${savepoint}` : "BEGIN IMMEDIATE");
      const result = action();
      this.db.exec(depth ? `RELEASE ${savepoint}` : "COMMIT");
      return result;
    } catch (error) {
      if (this.db.isTransaction) {
        this.db.exec(depth ? `ROLLBACK TO ${savepoint}` : "ROLLBACK");
        if (depth) this.db.exec(`RELEASE ${savepoint}`);
      }
      throw error;
    } finally {
      this.transactionDepth--;
    }
  }
  audit(actorId, action, targetId, metadata = {}) {
    this.db
      .prepare("INSERT INTO audit_events VALUES (?,?,?,?,?,?)")
      .run(
        randomUUID(),
        actorId,
        action,
        targetId,
        JSON.stringify(metadata),
        now(),
      );
  }
  audited(actorId, action, targetId, operation, metadata = {}) {
    return this.transaction(() => {
      const result = operation();
      this.audit(
        actorId,
        action,
        targetId || result.id || result.orderId,
        typeof metadata === "function" ? metadata(result) : metadata,
      );
      return result;
    });
  }
  seed() {
    const seed = JSON.parse(
      readFileSync(new URL("./seed/catalog.json", import.meta.url), "utf8"),
    );
    this.transaction(() => {
      for (const category of seed.categories) this.writeCategory(category);
      for (const product of seed.products)
        this.writeProduct(
          validateProduct(
            product,
            seed.categories.map((c) => c.id),
          ),
          product.id,
        );
      this.db
        .prepare("INSERT INTO settings VALUES (?,?)")
        .run("seed_complete", "1");
    });
  }
  writeCategory(category) {
    this.db
      .prepare(
        "INSERT INTO categories(id,image,created_at) VALUES (?,?,?) ON CONFLICT(id) DO UPDATE SET image=excluded.image",
      )
      .run(category.id, category.image, now());
    for (const language of languages)
      this.db
        .prepare(
          "INSERT INTO category_texts VALUES (?,?,?,?) ON CONFLICT(category_id,language) DO UPDATE SET name=excluded.name,description=excluded.description",
        )
        .run(
          category.id,
          language,
          category.texts[language].name,
          category.texts[language].description,
        );
  }
  categories() {
    return this.db
      .prepare("SELECT * FROM categories ORDER BY created_at,id")
      .all()
      .map((category) => ({
        id: category.id,
        image: category.image,
        texts: Object.fromEntries(
          this.db
            .prepare("SELECT * FROM category_texts WHERE category_id=?")
            .all(category.id)
            .map((row) => [
              row.language,
              { name: row.name, description: row.description },
            ]),
        ),
      }));
  }
  product(id) {
    const row = this.db.prepare("SELECT * FROM products WHERE id=?").get(id);
    if (!row) throw new ApiError(404, "NOT_FOUND", "Ürün bulunamadı.");
    const texts = Object.fromEntries(
      this.db
        .prepare("SELECT * FROM product_texts WHERE product_id=?")
        .all(id)
        .map((row) => [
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
    const variants = this.db
      .prepare(
        "SELECT * FROM variants WHERE product_id=? AND archived=0 ORDER BY sort_order,id",
      )
      .all(id)
      .map((variant) => ({
        id: variant.id,
        sku: variant.sku,
        hex: variant.hex,
        stockQuantity: variant.stock_quantity,
        image: variant.image,
        texts: Object.fromEntries(
          this.db
            .prepare(
              "SELECT language,name FROM variant_texts WHERE variant_id=?",
            )
            .all(variant.id)
            .map((v) => [v.language, v.name]),
        ),
      }));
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
        this.db
          .prepare("SELECT role,url FROM product_images WHERE product_id=?")
          .all(id)
          .map((image) => [image.role, image.url]),
      ),
    };
  }
  products() {
    return this.db
      .prepare("SELECT id FROM products ORDER BY created_at DESC,id")
      .all()
      .map((row) => this.product(row.id));
  }
  saveProduct(input, id) {
    const valid = validateProduct(
      input,
      this.categories().map((c) => c.id),
    );
    return this.transaction(() => {
      if (id) {
        const current = this.product(id);
        if (input.version !== current.version)
          throw new ApiError(
            409,
            "VERSION_CONFLICT",
            "Ürün veya stok başka bir işlemde değişti. Listeyi yenileyip tekrar deneyin.",
          );
      }
      return this.writeProduct(valid, id ?? randomUUID(), !!id);
    });
  }
  writeProduct(product, id, update = false) {
    const stamp = now();
    if (update)
      this.db
        .prepare(
          "UPDATE products SET slug=?,category_id=?,price_kurus=?,original_price_kurus=?,status=?,is_new=?,is_curated=?,version=version+1,updated_at=? WHERE id=?",
        )
        .run(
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
      this.db
        .prepare(
          "INSERT INTO products (id,slug,category_id,price_kurus,original_price_kurus,status,is_new,is_curated,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
        )
        .run(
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
      this.db
        .prepare(
          `INSERT INTO product_texts VALUES (?,?,?,?,?,?,?,?,?,?) ON CONFLICT(product_id,language) DO UPDATE SET name=excluded.name,short_description=excluded.short_description,description=excluded.description,dimensions=excluded.dimensions,material=excluded.material,origin=excluded.origin,care=excluded.care,badge=excluded.badge`,
        )
        .run(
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
    this.db.prepare("DELETE FROM product_images WHERE product_id=?").run(id);
    for (const [role, url] of Object.entries(product.images))
      if (url)
        this.db
          .prepare("INSERT INTO product_images VALUES (?,?,?)")
          .run(id, role, url);
    this.db
      .prepare("UPDATE variants SET archived=1 WHERE product_id=?")
      .run(id);
    for (const variant of product.variants) {
      const variantId = variant.id ?? randomUUID();
      const old = this.db
        .prepare("SELECT * FROM variants WHERE id=?")
        .get(variantId);
      if (old && old.product_id !== id) fail("Varyant başka bir ürüne ait.");
      this.db
        .prepare(
          "INSERT INTO variants VALUES (?,?,?,?,?,?,0,?) ON CONFLICT(id) DO UPDATE SET sku=excluded.sku,hex=excluded.hex,stock_quantity=excluded.stock_quantity,image=excluded.image,archived=0,sort_order=excluded.sort_order",
        )
        .run(
          variantId,
          id,
          variant.sku,
          variant.hex,
          variant.stockQuantity,
          variant.image,
          variant.sortOrder,
        );
      for (const language of languages)
        this.db
          .prepare(
            "INSERT INTO variant_texts VALUES (?,?,?) ON CONFLICT(variant_id,language) DO UPDATE SET name=excluded.name",
          )
          .run(variantId, language, variant.texts[language]);
      const delta = variant.stockQuantity - (old?.stock_quantity ?? 0);
      if (delta)
        this.db
          .prepare("INSERT INTO stock_movements VALUES (?,?,?,?,?,?)")
          .run(
            randomUUID(),
            variantId,
            delta,
            update ? "admin_adjustment" : "initial_stock",
            id,
            stamp,
          );
    }
    return this.product(id);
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
  catalog() {
    const dictionary = {};
    const documents = this.products().filter(
      (product) => product.status === "active",
    );
    const categories = this.categories().map((category) => {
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
          name: "Tüm Seçki",
          description: "",
          image: "",
          count: documents.length,
        },
        ...categories,
      ],
      translations: dictionary,
    };
  }
  orderToken(id) {
    return createHmac(
      "sha256",
      this.db
        .prepare("SELECT value FROM settings WHERE key=?")
        .get("order_secret").value,
    )
      .update(id)
      .digest("base64url");
  }
  pruneExpiredGuestData(nowMs = Date.now()) {
    this.db
      .prepare(
        "DELETE FROM guest_carts WHERE guest_hash IN (SELECT token_hash FROM guest_sessions WHERE expires_at<=?)",
      )
      .run(nowMs);
    this.db
      .prepare(
        "DELETE FROM cart_imports WHERE guest_hash IN (SELECT token_hash FROM guest_sessions WHERE expires_at<=?)",
      )
      .run(nowMs);
    this.db
      .prepare(
        "DELETE FROM guest_sessions WHERE expires_at<=? AND token_hash NOT IN (SELECT guest_hash FROM order_owners)",
      )
      .run(nowMs);
  }
  createGuestSession(tokenHash, expiresAt) {
    return this.transaction(() => {
      const stamp = now();
      this.pruneExpiredGuestData();
      this.db
        .prepare("INSERT INTO guest_sessions (token_hash, expires_at) VALUES (?, ?)")
        .run(tokenHash, expiresAt);
      this.db
        .prepare(
          "INSERT INTO guest_carts (guest_hash, version, import_warnings_json, updated_at) VALUES (?, 1, '[]', ?)",
        )
        .run(tokenHash, stamp);
      return this.cart(tokenHash);
    });
  }
  logoutGuest(guestHash) {
    if (!guestHash) return;
    this.transaction(() => {
      this.db
        .prepare("UPDATE guest_sessions SET expires_at=0 WHERE token_hash=?")
        .run(guestHash);
      this.db
        .prepare("DELETE FROM guest_carts WHERE guest_hash=?")
        .run(guestHash);
      this.db
        .prepare("DELETE FROM cart_imports WHERE guest_hash=?")
        .run(guestHash);
    });
  }
  cart(guestHash) {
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
    const activeSession = this.db
      .prepare(
        "SELECT token_hash FROM guest_sessions WHERE token_hash=? AND expires_at>?",
      )
      .get(guestHash, Date.now());
    if (!activeSession) return empty(false, 0, []);
    const cartRow = this.db
      .prepare(
        "SELECT version, import_warnings_json FROM guest_carts WHERE guest_hash=?",
      )
      .get(guestHash);
    if (!cartRow) return empty(true, 0, []);
    let importWarnings = [];
    try {
      const parsed = JSON.parse(cartRow.import_warnings_json || "[]");
      if (Array.isArray(parsed)) importWarnings = parsed;
    } catch {}
    const rows = this.db
      .prepare(
        "SELECT variant_id, quantity FROM cart_items WHERE guest_hash=? ORDER BY rowid",
      )
      .all(guestHash);
    if (!rows.length) return empty(true, cartRow.version, importWarnings);
    const dictionary = {};
    for (const category of this.categories())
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
      const variantRow = this.db
        .prepare("SELECT * FROM variants WHERE id=?")
        .get(row.variant_id);
      if (!variantRow) continue;
      const productDoc = this.product(variantRow.product_id);
      const publicProduct = this.publicProduct(productDoc, dictionary);
      const variantTexts = Object.fromEntries(
        this.db
          .prepare("SELECT language, name FROM variant_texts WHERE variant_id=?")
          .all(variantRow.id)
          .map((t) => [t.language, t.name]),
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
  assertCartVersion(guestHash, expectedVersion) {
    const cartRow = guestHash
      ? this.db
          .prepare("SELECT version FROM guest_carts WHERE guest_hash=?")
          .get(guestHash)
      : null;
    const actualVersion = cartRow?.version ?? 0;
    if (actualVersion !== expectedVersion)
      throw new ApiError(
        409,
        "CART_CONFLICT",
        "Sepetiniz başka bir işlemde güncellendi. Güncel sepet yüklendi.",
        undefined,
        { cart: this.cart(guestHash) },
      );
    return cartRow;
  }
  addCartItem(guestHash, input, ensureSessionFn) {
    if (!input || typeof input !== "object" || Array.isArray(input))
      fail("Geçerli sepet bilgisi gönderin.");
    const variantId =
      typeof input.variantId === "string" && input.variantId.trim()
        ? input.variantId.trim()
        : fail("Varyant kimliği gerekli.");
    const quantity = integer(input.quantity, "Adet", 1, 99);
    const expectedVersion = integer(input.expectedVersion, "Sepet sürümü", 0);
    return this.transaction(() => {
      let activeHash = guestHash;
      if (!activeHash) {
        if (expectedVersion !== 0)
          throw new ApiError(
            409,
            "CART_CONFLICT",
            "Sepet oturumunuz yenilendi. Güncel sepet yüklendi.",
            undefined,
            { cart: this.cart(null) },
          );
      } else {
        this.assertCartVersion(activeHash, expectedVersion);
      }
      const variantRow = this.db
        .prepare("SELECT * FROM variants WHERE id=? AND archived=0")
        .get(variantId);
      if (!variantRow)
        throw new ApiError(
          409,
          "PRODUCT_UNAVAILABLE",
          "Seçilen ürün veya varyant satışta değil.",
        );
      const productDoc = this.product(variantRow.product_id);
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
        activeHash = ensureSessionFn();
        this.pruneExpiredGuestData();
        this.db
          .prepare(
            "INSERT INTO guest_carts (guest_hash, version, import_warnings_json, updated_at) VALUES (?, 1, '[]', ?)",
          )
          .run(activeHash, stamp);
        createdCart = true;
      } else if (
        !this.db
          .prepare("SELECT guest_hash FROM guest_carts WHERE guest_hash=?")
          .get(activeHash)
      ) {
        this.db
          .prepare(
            "INSERT INTO guest_carts (guest_hash, version, import_warnings_json, updated_at) VALUES (?, 1, '[]', ?)",
          )
          .run(activeHash, stamp);
        createdCart = true;
      }
      const existing = this.db
        .prepare(
          "SELECT quantity FROM cart_items WHERE guest_hash=? AND variant_id=?",
        )
        .get(activeHash, variantId);
      if (!existing) {
        const count = this.db
          .prepare("SELECT count(*) AS n FROM cart_items WHERE guest_hash=?")
          .get(activeHash).n;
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
          { cart: createdCart ? this.cart(null) : this.cart(activeHash) },
        );
      this.db
        .prepare(
          "INSERT INTO cart_items (guest_hash, variant_id, quantity, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(guest_hash, variant_id) DO UPDATE SET quantity=excluded.quantity, updated_at=excluded.updated_at",
        )
        .run(activeHash, variantId, nextQty, stamp);
      if (!createdCart)
        this.db
          .prepare(
            "UPDATE guest_carts SET version=version+1, updated_at=? WHERE guest_hash=?",
          )
          .run(stamp, activeHash);
      return this.cart(activeHash);
    });
  }
  updateCartItem(guestHash, variantId, input) {
    if (!input || typeof input !== "object" || Array.isArray(input))
      fail("Geçerli sepet bilgisi gönderin.");
    const quantity = integer(input.quantity, "Adet", 0, 99);
    const expectedVersion = integer(input.expectedVersion, "Sepet sürümü", 1);
    return this.transaction(() => {
      this.assertCartVersion(guestHash, expectedVersion);
      const stamp = now();
      if (quantity === 0) {
        this.db
          .prepare(
            "DELETE FROM cart_items WHERE guest_hash=? AND variant_id=?",
          )
          .run(guestHash, variantId);
      } else {
        const existing = this.db
          .prepare(
            "SELECT quantity FROM cart_items WHERE guest_hash=? AND variant_id=?",
          )
          .get(guestHash, variantId);
        if (!existing)
          throw new ApiError(404, "NOT_FOUND", "Sepet kalemi bulunamadı.");
        const variantRow = this.db
          .prepare("SELECT * FROM variants WHERE id=? AND archived=0")
          .get(variantId);
        if (!variantRow)
          throw new ApiError(
            409,
            "PRODUCT_UNAVAILABLE",
            "Seçilen ürün veya varyant satışta değil.",
            undefined,
            { cart: this.cart(guestHash) },
          );
        const productDoc = this.product(variantRow.product_id);
        if (productDoc.status !== "active")
          throw new ApiError(
            409,
            "PRODUCT_UNAVAILABLE",
            "Seçilen ürün artık satışta değil.",
            undefined,
            { cart: this.cart(guestHash) },
          );
        if (quantity > Math.min(variantRow.stock_quantity, 99))
          throw new ApiError(
            409,
            "INSUFFICIENT_STOCK",
            "Seçilen adet için yeterli stok yok.",
            undefined,
            { cart: this.cart(guestHash) },
          );
        this.db
          .prepare(
            "UPDATE cart_items SET quantity=?, updated_at=? WHERE guest_hash=? AND variant_id=?",
          )
          .run(quantity, stamp, guestHash, variantId);
      }
      this.db
        .prepare(
          "UPDATE guest_carts SET version=version+1, updated_at=? WHERE guest_hash=?",
        )
        .run(stamp, guestHash);
      return this.cart(guestHash);
    });
  }
  removeCartItem(guestHash, variantId, input) {
    if (!input || typeof input !== "object" || Array.isArray(input))
      fail("Geçerli sepet bilgisi gönderin.");
    const expectedVersion = integer(input.expectedVersion, "Sepet sürümü", 1);
    return this.transaction(() => {
      this.assertCartVersion(guestHash, expectedVersion);
      const stamp = now();
      this.db
        .prepare("DELETE FROM cart_items WHERE guest_hash=? AND variant_id=?")
        .run(guestHash, variantId);
      this.db
        .prepare(
          "UPDATE guest_carts SET version=version+1, updated_at=? WHERE guest_hash=?",
        )
        .run(stamp, guestHash);
      return this.cart(guestHash);
    });
  }
  clearCart(guestHash, input) {
    if (!input || typeof input !== "object" || Array.isArray(input))
      fail("Geçerli sepet bilgisi gönderin.");
    const expectedVersion = integer(input.expectedVersion, "Sepet sürümü", 1);
    return this.transaction(() => {
      this.assertCartVersion(guestHash, expectedVersion);
      const stamp = now();
      this.db
        .prepare("DELETE FROM cart_items WHERE guest_hash=?")
        .run(guestHash);
      this.db
        .prepare(
          "UPDATE guest_carts SET version=version+1, updated_at=? WHERE guest_hash=?",
        )
        .run(stamp, guestHash);
      return this.cart(guestHash);
    });
  }
  clearImportWarnings(guestHash, input) {
    if (!input || typeof input !== "object" || Array.isArray(input))
      fail("Geçerli sepet bilgisi gönderin.");
    const expectedVersion = integer(input.expectedVersion, "Sepet sürümü", 1);
    return this.transaction(() => {
      this.assertCartVersion(guestHash, expectedVersion);
      const stamp = now();
      this.db
        .prepare(
          "UPDATE guest_carts SET import_warnings_json='[]', version=version+1, updated_at=? WHERE guest_hash=?",
        )
        .run(stamp, guestHash);
      return this.cart(guestHash);
    });
  }
  importCartItems(guestHash, input, idempotencyKey) {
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
      .filter((item) => item && typeof item === "object" && !Array.isArray(item))
      .map((item) => ({
        productId:
          typeof item.productId === "string" ? item.productId.trim().slice(0, 100) : "",
        variantId:
          typeof item.variantId === "string" ? item.variantId.trim().slice(0, 100) : "",
        selectedColor:
          typeof item.selectedColor === "string"
            ? item.selectedColor.trim().slice(0, 150)
            : "",
        quantity: Number.isInteger(item.quantity) ? item.quantity : 0,
      }));
    // Expected version is intentionally excluded from requestHash so a retry after
    // response loss (when the server cart version already incremented) replays cleanly.
    const requestHash = hash(JSON.stringify(normalized));
    return this.transaction(() => {
      const existingImport = this.db
        .prepare("SELECT * FROM cart_imports WHERE idempotency_key=?")
        .get(idempotencyKey);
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
          cart: this.cart(guestHash),
        };
      }
      this.assertCartVersion(guestHash, expectedVersion);
      const stamp = now();
      if (
        !this.db
          .prepare("SELECT guest_hash FROM guest_carts WHERE guest_hash=?")
          .get(guestHash)
      ) {
        this.db
          .prepare(
            "INSERT INTO guest_carts (guest_hash, version, import_warnings_json, updated_at) VALUES (?, 1, '[]', ?)",
          )
          .run(guestHash, stamp);
      }
      const existingCartRow = this.db
        .prepare("SELECT import_warnings_json FROM guest_carts WHERE guest_hash=?")
        .get(guestHash);
      let priorWarnings = [];
      try {
        const parsed = JSON.parse(existingCartRow?.import_warnings_json || "[]");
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
          ? this.db
              .prepare("SELECT * FROM variants WHERE id=? AND archived=0")
              .get(entry.variantId)
          : null;
        if (!variantRow && entry.productId) {
          const candidates = this.db
            .prepare(
              "SELECT v.*, vt.name AS tr_name FROM variants v LEFT JOIN variant_texts vt ON vt.variant_id=v.id AND vt.language='tr' WHERE v.product_id=? AND v.archived=0",
            )
            .all(entry.productId);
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
        const productDoc = this.product(variantRow.product_id);
        const variantTr =
          this.db
            .prepare(
              "SELECT name FROM variant_texts WHERE variant_id=? AND language='tr'",
            )
            .get(variantRow.id)?.name || variantRow.sku;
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
        const existingItem = this.db
          .prepare(
            "SELECT quantity FROM cart_items WHERE guest_hash=? AND variant_id=?",
          )
          .get(guestHash, variantRow.id);
        if (!existingItem) {
          const count = this.db
            .prepare("SELECT count(*) AS n FROM cart_items WHERE guest_hash=?")
            .get(guestHash).n;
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
          this.db
            .prepare(
              "INSERT INTO cart_items (guest_hash, variant_id, quantity, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(guest_hash, variant_id) DO UPDATE SET quantity=excluded.quantity, updated_at=excluded.updated_at",
            )
            .run(guestHash, variantRow.id, targetQty, stamp);
          importedCount++;
        }
      }
      const mergedWarnings = [...priorWarnings, ...warnings].slice(-50);
      this.db
        .prepare(
          "UPDATE guest_carts SET version=version+1, import_warnings_json=?, updated_at=? WHERE guest_hash=?",
        )
        .run(JSON.stringify(mergedWarnings), stamp, guestHash);
      const summary = { importedCount, warnings };
      this.db
        .prepare(
          "INSERT INTO cart_imports (idempotency_key, guest_hash, request_hash, result_json, created_at) VALUES (?, ?, ?, ?, ?)",
        )
        .run(idempotencyKey, guestHash, requestHash, JSON.stringify(summary), stamp);
      return {
        ...summary,
        cart: this.cart(guestHash),
      };
    });
  }
  createOrder(input, idempotencyKey, guestHash = null) {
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
      totalInKurus: integer(input.expectedTotals.totalInKurus, "Genel toplam", 1),
    };
    const requestHash = hash(
      JSON.stringify({
        customer,
        cartVersion,
        expectedPrices: expectedPriceEntries,
        expectedTotals,
      }),
    );
    return this.transaction(() => {
      const existing = this.db
        .prepare("SELECT * FROM orders WHERE idempotency_key=?")
        .get(idempotencyKey);
      if (existing) {
        const owner = this.db
          .prepare("SELECT guest_hash FROM order_owners WHERE order_id=?")
          .get(existing.id);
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
        return this.order(existing.id);
      }
      this.assertCartVersion(guestHash, cartVersion);
      const cartRows = this.db
        .prepare(
          "SELECT variant_id, quantity FROM cart_items WHERE guest_hash=? ORDER BY rowid",
        )
        .all(guestHash);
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
        const variantRow = this.db
          .prepare("SELECT * FROM variants WHERE id=? AND archived=0")
          .get(row.variant_id);
        if (!variantRow)
          throw new ApiError(
            409,
            "PRODUCT_UNAVAILABLE",
            "Sepetteki ürün veya varyant artık satışta değil.",
            undefined,
            { cart: this.cart(guestHash) },
          );
        const product = this.product(variantRow.product_id);
        const variant = product.variants.find((v) => v.id === row.variant_id);
        if (product.status !== "active" || !variant)
          throw new ApiError(
            409,
            "PRODUCT_UNAVAILABLE",
            "Sepetteki ürün veya varyant artık satışta değil.",
            undefined,
            { cart: this.cart(guestHash) },
          );
        if (expectedPrices[row.variant_id] !== product.priceInKurus)
          throw new ApiError(
            409,
            "PRICE_CHANGED",
            "Ürün fiyatı değişti. Güncel tutarı inceleyip tekrar onaylayın.",
            undefined,
            { cart: this.cart(guestHash) },
          );
        if (variant.stockQuantity < row.quantity)
          throw new ApiError(
            409,
            "INSUFFICIENT_STOCK",
            "Seçilen adet için yeterli stok yok.",
            undefined,
            { cart: this.cart(guestHash) },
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
          { cart: this.cart(guestHash) },
        );
      for (const category of this.categories())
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
      this.db
        .prepare("INSERT INTO orders VALUES (?,?,?,?,?,?,?,?,?,?,?,?)")
        .run(
          id,
          hash(this.orderToken(id)),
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
      this.db
        .prepare("INSERT INTO order_owners VALUES (?,?)")
        .run(id, guestHash);
      for (const { item, product } of snapshots) {
        this.db.prepare("INSERT INTO order_items VALUES (?,?,?,?,?,?)").run(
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
        const result = this.db
          .prepare(
            "UPDATE variants SET stock_quantity=stock_quantity-? WHERE id=? AND stock_quantity>=?",
          )
          .run(item.quantity, item.variantId, item.quantity);
        if (result.changes !== 1)
          throw new ApiError(
            409,
            "INSUFFICIENT_STOCK",
            "Stok başka bir siparişte değişti.",
          );
        this.db
          .prepare("INSERT INTO stock_movements VALUES (?,?,?,?,?,?)")
          .run(randomUUID(), item.variantId, -item.quantity, "order", id, date);
        this.db
          .prepare(
            "UPDATE products SET version=version+1,updated_at=? WHERE id=?",
          )
          .run(date, item.productId);
      }
      this.db
        .prepare("INSERT INTO payment_attempts VALUES (?,?,?,?,?,?,?,?)")
        .run(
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
      this.db
        .prepare("DELETE FROM cart_items WHERE guest_hash=?")
        .run(guestHash);
      this.db
        .prepare(
          "UPDATE guest_carts SET version=version+1, updated_at=? WHERE guest_hash=?",
        )
        .run(date, guestHash);
      return this.order(id);
    });
  }
  order(id) {
    const row = this.db.prepare("SELECT * FROM orders WHERE id=?").get(id);
    if (!row) throw new ApiError(404, "NOT_FOUND", "Sipariş bulunamadı.");
    const snapshots = this.db
      .prepare(
        "SELECT snapshot_json FROM order_items WHERE order_id=? ORDER BY rowid",
      )
      .all(id)
      .map((item) => JSON.parse(item.snapshot_json));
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
  orders() {
    return this.db
      .prepare("SELECT id FROM orders ORDER BY created_at DESC LIMIT 200")
      .all()
      .map((row) => this.order(row.id));
  }
  updateOrderStatus(id, status) {
    return this.transaction(() => {
      const order = this.order(id);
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
          this.db
            .prepare(
              "UPDATE variants SET stock_quantity=stock_quantity+? WHERE id=?",
            )
            .run(item.quantity, item.variantId);
          this.db
            .prepare("INSERT INTO stock_movements VALUES (?,?,?,?,?,?)")
            .run(
              randomUUID(),
              item.variantId,
              item.quantity,
              "order_cancelled",
              id,
              now(),
            );
          this.db
            .prepare(
              "UPDATE products SET version=version+1,updated_at=? WHERE id=?",
            )
            .run(now(), item.product.id);
        }
      this.db.prepare("UPDATE orders SET status=? WHERE id=?").run(status, id);
      if (status === "cancelled")
        this.db
          .prepare(
            "UPDATE payment_attempts SET status='cancelled_simulated' WHERE order_id=?",
          )
          .run(id);
      return this.order(id);
    });
  }
}
