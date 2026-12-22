PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL) STRICT;
CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY, image TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL
) STRICT;
CREATE TABLE IF NOT EXISTS category_texts (
  category_id TEXT NOT NULL REFERENCES categories(id), language TEXT NOT NULL CHECK(language IN ('tr','en','de')),
  name TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', PRIMARY KEY(category_id,language)
) STRICT;
CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY, slug TEXT NOT NULL UNIQUE, category_id TEXT NOT NULL REFERENCES categories(id),
  price_kurus INTEGER NOT NULL CHECK(price_kurus>0), original_price_kurus INTEGER,
  status TEXT NOT NULL CHECK(status IN ('draft','active','archived')),
  is_new INTEGER NOT NULL DEFAULT 0, is_curated INTEGER NOT NULL DEFAULT 0,
  version INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
) STRICT;
CREATE TABLE IF NOT EXISTS product_texts (
  product_id TEXT NOT NULL REFERENCES products(id), language TEXT NOT NULL CHECK(language IN ('tr','en','de')),
  name TEXT NOT NULL, short_description TEXT NOT NULL DEFAULT '', description TEXT NOT NULL DEFAULT '',
  dimensions TEXT NOT NULL DEFAULT '', material TEXT NOT NULL DEFAULT '', origin TEXT NOT NULL DEFAULT '',
  care TEXT NOT NULL DEFAULT '', badge TEXT NOT NULL DEFAULT '', PRIMARY KEY(product_id,language)
) STRICT;
CREATE TABLE IF NOT EXISTS product_images (
  product_id TEXT NOT NULL REFERENCES products(id), role TEXT NOT NULL CHECK(role IN ('primary','secondary','lifestyle')),
  url TEXT NOT NULL, PRIMARY KEY(product_id,role)
) STRICT;
CREATE TABLE IF NOT EXISTS variants (
  id TEXT PRIMARY KEY, product_id TEXT NOT NULL REFERENCES products(id), sku TEXT NOT NULL UNIQUE,
  hex TEXT NOT NULL, stock_quantity INTEGER NOT NULL CHECK(stock_quantity>=0), image TEXT NOT NULL DEFAULT '',
  archived INTEGER NOT NULL DEFAULT 0, sort_order INTEGER NOT NULL DEFAULT 0
) STRICT;
CREATE TABLE IF NOT EXISTS variant_texts (
  variant_id TEXT NOT NULL REFERENCES variants(id), language TEXT NOT NULL CHECK(language IN ('tr','en','de')),
  name TEXT NOT NULL, PRIMARY KEY(variant_id,language)
) STRICT;
CREATE TABLE IF NOT EXISTS stock_movements (
  id TEXT PRIMARY KEY, variant_id TEXT NOT NULL REFERENCES variants(id), delta INTEGER NOT NULL,
  reason TEXT NOT NULL, reference_id TEXT, created_at TEXT NOT NULL
) STRICT;
CREATE TABLE IF NOT EXISTS admins (
  id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, created_at TEXT NOT NULL
) STRICT;
CREATE TABLE IF NOT EXISTS admin_sessions (
  token_hash TEXT PRIMARY KEY, admin_id TEXT NOT NULL REFERENCES admins(id), expires_at INTEGER NOT NULL
) STRICT;
CREATE TABLE IF NOT EXISTS uploads (
  id TEXT PRIMARY KEY, path TEXT NOT NULL UNIQUE, mime TEXT NOT NULL, size INTEGER NOT NULL,
  admin_id TEXT NOT NULL REFERENCES admins(id), created_at TEXT NOT NULL
) STRICT;
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY, access_token_hash TEXT NOT NULL, idempotency_key TEXT NOT NULL UNIQUE,
  request_hash TEXT NOT NULL, status TEXT NOT NULL, payment_method TEXT NOT NULL,
  customer_json TEXT NOT NULL, subtotal_kurus INTEGER NOT NULL, shipping_kurus INTEGER NOT NULL,
  total_kurus INTEGER NOT NULL, created_at TEXT NOT NULL, estimated_delivery TEXT NOT NULL
) STRICT;
CREATE TABLE IF NOT EXISTS order_items (
  id TEXT PRIMARY KEY, order_id TEXT NOT NULL REFERENCES orders(id), variant_id TEXT NOT NULL REFERENCES variants(id),
  quantity INTEGER NOT NULL CHECK(quantity>0), unit_price_kurus INTEGER NOT NULL CHECK(unit_price_kurus>0),
  snapshot_json TEXT NOT NULL
) STRICT;
CREATE TABLE IF NOT EXISTS payment_attempts (
  id TEXT PRIMARY KEY, order_id TEXT NOT NULL REFERENCES orders(id), amount_kurus INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'TRY', method TEXT NOT NULL, status TEXT NOT NULL,
  is_simulated INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL
) STRICT;
CREATE INDEX IF NOT EXISTS idx_products_status ON products(status);
CREATE INDEX IF NOT EXISTS idx_variants_product ON variants(product_id);
CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at);
CREATE TABLE IF NOT EXISTS admin_security (
  admin_id TEXT PRIMARY KEY REFERENCES admins(id), role TEXT NOT NULL DEFAULT 'owner'
    CHECK(role IN ('owner','catalog','fulfillment','viewer')),
  mfa_secret TEXT, last_totp_step INTEGER NOT NULL DEFAULT -1
) STRICT;
CREATE TABLE IF NOT EXISTS session_security (
  token_hash TEXT PRIMARY KEY REFERENCES admin_sessions(token_hash) ON DELETE CASCADE,
  verified INTEGER NOT NULL DEFAULT 0, pending_secret TEXT
) STRICT;
CREATE TABLE IF NOT EXISTS guest_sessions (
  token_hash TEXT PRIMARY KEY, expires_at INTEGER NOT NULL
) STRICT;
CREATE TABLE IF NOT EXISTS guest_carts (
  guest_hash TEXT PRIMARY KEY REFERENCES guest_sessions(token_hash) ON DELETE CASCADE,
  version INTEGER NOT NULL DEFAULT 1 CHECK(version >= 1),
  import_warnings_json TEXT NOT NULL DEFAULT '[]',
  updated_at TEXT NOT NULL
) STRICT;
CREATE TABLE IF NOT EXISTS cart_items (
  guest_hash TEXT NOT NULL REFERENCES guest_carts(guest_hash) ON DELETE CASCADE,
  variant_id TEXT NOT NULL REFERENCES variants(id),
  quantity INTEGER NOT NULL CHECK(quantity > 0 AND quantity <= 99),
  updated_at TEXT NOT NULL,
  PRIMARY KEY(guest_hash, variant_id)
) STRICT;
CREATE INDEX IF NOT EXISTS idx_cart_items_guest ON cart_items(guest_hash);
CREATE TABLE IF NOT EXISTS cart_imports (
  idempotency_key TEXT PRIMARY KEY,
  guest_hash TEXT NOT NULL REFERENCES guest_sessions(token_hash) ON DELETE CASCADE,
  request_hash TEXT NOT NULL,
  result_json TEXT NOT NULL,
  created_at TEXT NOT NULL
) STRICT;
CREATE TABLE IF NOT EXISTS order_owners (
  order_id TEXT PRIMARY KEY REFERENCES orders(id), guest_hash TEXT NOT NULL REFERENCES guest_sessions(token_hash)
) STRICT;
CREATE INDEX IF NOT EXISTS idx_order_owners_guest ON order_owners(guest_hash);
CREATE TABLE IF NOT EXISTS audit_events (
  id TEXT PRIMARY KEY, actor_id TEXT NOT NULL, action TEXT NOT NULL,
  target_id TEXT NOT NULL, metadata_json TEXT NOT NULL, created_at TEXT NOT NULL
) STRICT;
CREATE TRIGGER IF NOT EXISTS audit_no_update BEFORE UPDATE ON audit_events
BEGIN SELECT RAISE(ABORT, 'Audit events are append-only'); END;
CREATE TRIGGER IF NOT EXISTS audit_no_delete BEFORE DELETE ON audit_events
BEGIN SELECT RAISE(ABORT, 'Audit events are append-only'); END;
