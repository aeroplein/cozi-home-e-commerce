import express from "express";
import { randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import {
  mkdirSync,
  writeFileSync,
  readFileSync,
  existsSync,
  readdirSync,
  copyFileSync,
  unlinkSync,
} from "node:fs";
import { join } from "node:path";
import { Store, hash } from "./store.mjs";
import { ApiError, fail, imageUrl, languages, text } from "./validation.mjs";
import {
  passwordHash,
  passwordMatches,
  encryptionKey,
  seal,
  unseal,
  newTotpSecret,
  verifyTotp,
  readCookie,
  requirePermission,
  securityHeaders,
} from "./security.mjs";
const sessionDuration = 8 * 60 * 60 * 1000;
const asyncRoute = (handler) => (req, res, next) =>
  Promise.resolve(handler(req, res, next)).catch(next);

export function createApp({
  dataDirectory,
  store = new Store(join(dataDirectory, "ticket.sqlite")),
  setupToken,
  allowedOrigins = ["http://127.0.0.1:3000", "http://localhost:3000"],
  secureCookies = false,
  production = false,
  publicOrigin = allowedOrigins[0],
  trustProxy = false,
  mfaEncryptionKey,
} = {}) {
  secureCookies = production || secureCookies;
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", trustProxy);
  app.use(securityHeaders({ production, publicOrigin }));
  mkdirSync(join(dataDirectory, "uploads"), { recursive: true });
  const mfaKey = encryptionKey(dataDirectory, mfaEncryptionKey, production);
  // Packaged prototype photos are also available on a clean installation.
  const seedAssets = new URL("./seed/assets/", import.meta.url);
  for (const filename of readdirSync(seedAssets)) {
    if (!/^[a-f0-9-]{36}\.png$/.test(filename)) continue;
    const destination = join(dataDirectory, "uploads", filename);
    if (!existsSync(destination))
      copyFileSync(new URL(filename, seedAssets), destination);
  }
  let bootstrapToken = setupToken;
  const bootstrapFile = join(dataDirectory, "admin-setup-token.txt");
  if (
    !store.db.prepare("SELECT id FROM admins LIMIT 1").get() &&
    !bootstrapToken
  ) {
    if (existsSync(bootstrapFile))
      bootstrapToken = readFileSync(bootstrapFile, "utf8").trim();
    else {
      bootstrapToken = randomBytes(32).toString("base64url");
      writeFileSync(bootstrapFile, bootstrapToken + "\n", { mode: 0o600 });
    }
  }
  app.use((req, res, next) => {
    req.requestId = randomUUID();
    res.setHeader("X-Request-ID", req.requestId);
    if (req.path.startsWith("/api/"))
      res.setHeader("Cache-Control", "no-store");
    if (!["GET", "HEAD", "OPTIONS"].includes(req.method)) {
      const origin = req.get("origin");
      if (
        req.get("sec-fetch-site") === "cross-site" ||
        (origin && !allowedOrigins.includes(origin))
      )
        return res.status(403).json({
          code: "ORIGIN_REJECTED",
          message: "Bu kaynaktan işlem yapılamaz.",
        });
    }
    next();
  });
  app.use(express.json({ limit: "256kb" }));
  app.use("/api", (req, res, next) => {
    if (
      !["GET", "HEAD", "OPTIONS"].includes(req.method) &&
      req.path !== "/admin/uploads"
    ) {
      if (!req.is("application/json"))
        return res
          .status(415)
          .json({
            code: "JSON_REQUIRED",
            message: "JSON biçiminde veri gönderin.",
          });
      if (!req.body || typeof req.body !== "object" || Array.isArray(req.body))
        return res
          .status(400)
          .json({
            code: "INVALID_BODY",
            message: "Geçerli bir nesne gönderin.",
          });
    }
    next();
  });
  app.use("/storage", (req, res) =>
    res.status(404).json({ code: "NOT_FOUND", message: "Bulunamadı." }),
  );
  app.use(
    "/uploads",
    express.static(join(dataDirectory, "uploads"), {
      dotfiles: "deny",
      index: false,
      maxAge: "1d",
    }),
  );
  const cookieToken = (req) => readCookie(req, "ticket_admin");
  const session = (req) => {
    const token = cookieToken(req);
    return token
      ? store.db
          .prepare(
            "SELECT admins.id,admins.email,admin_security.role,admin_security.mfa_secret IS NOT NULL AS mfaEnabled,COALESCE(session_security.verified,0) AS mfaVerified FROM admin_sessions JOIN admins ON admins.id=admin_sessions.admin_id JOIN admin_security ON admin_security.admin_id=admins.id LEFT JOIN session_security USING(token_hash) WHERE token_hash=? AND expires_at>?",
          )
          .get(hash(token), Date.now())
      : null;
  };
  const requireAdmin = (req, res, next) => {
    req.admin = session(req);
    if (!req.admin)
      return res
        .status(401)
        .json({ code: "UNAUTHORIZED", message: "Yönetici girişi gerekli." });
    if (!req.admin.mfaVerified)
      return res
        .status(403)
        .json({
          code: "MFA_REQUIRED",
          message: "İki aşamalı doğrulamayı tamamlayın.",
        });
    next();
  };
  const permit = (permission) => (req, res, next) => {
    try {
      requirePermission(req.admin, permission);
      next();
    } catch (error) {
      next(error);
    }
  };
  const makeSession = (res, adminId, verified = false) => {
    const token = randomBytes(32).toString("base64url");
    store.db
      .prepare("DELETE FROM admin_sessions WHERE expires_at<=?")
      .run(Date.now());
    store.db
      .prepare("INSERT INTO admin_sessions VALUES (?,?,?)")
      .run(
        hash(token),
        adminId,
        Date.now() + (verified ? sessionDuration : 5 * 60 * 1000),
      );
    store.db
      .prepare("INSERT INTO session_security(token_hash,verified) VALUES (?,?)")
      .run(hash(token), +verified);
    res.cookie("ticket_admin", token, {
      httpOnly: true,
      sameSite: "strict",
      secure: secureCookies,
      path: "/api/admin",
      maxAge: verified ? sessionDuration : 5 * 60 * 1000,
    });
    return token;
  };
  const attempts = new Map();
  const rateLimit = (limit, windowMs) => (req, res, next) => {
    const key = `${req.route?.path ?? req.baseUrl}:${req.ip}`;
    const existing = attempts.get(key);
    const bucket =
      existing && existing.until > Date.now()
        ? existing
        : { count: 0, until: Date.now() + windowMs };
    bucket.count++;
    attempts.set(key, bucket);
    if (attempts.size > 10000)
      for (const [key, value] of attempts)
        if (value.until < Date.now()) attempts.delete(key);
    if (attempts.size > 10000) attempts.delete(attempts.keys().next().value);
    if (bucket.count > limit) {
      res.set(
        "Retry-After",
        String(Math.ceil((bucket.until - Date.now()) / 1000)),
      );
      return res.status(429).json({
        code: "RATE_LIMITED",
        message: "Çok fazla deneme yapıldı. Bir süre sonra tekrar deneyin.",
      });
    }
    next();
  };
  app.get("/api/health", (req, res) =>
    res.json({ ok: true, storage: "sqlite" }),
  );
  app.get("/api/catalog", (req, res) => res.json(store.catalog()));
  app.get("/api/admin/session", (req, res) =>
    res.json({
      admin: session(req) ?? null,
      setupRequired: !store.db.prepare("SELECT id FROM admins LIMIT 1").get(),
    }),
  );
  app.post(
    "/api/admin/setup",
    rateLimit(5, 15 * 60 * 1000),
    asyncRoute(async (req, res) => {
      if (store.db.prepare("SELECT id FROM admins LIMIT 1").get())
        throw new ApiError(
          409,
          "ALREADY_CONFIGURED",
          "Yönetici hesabı zaten oluşturulmuş.",
        );
      const submitted =
        typeof req.body.token === "string" ? req.body.token : "";
      if (
        !bootstrapToken ||
        !timingSafeEqual(
          Buffer.from(hash(submitted)),
          Buffer.from(hash(bootstrapToken)),
        )
      )
        throw new ApiError(
          403,
          "INVALID_SETUP_TOKEN",
          "Kurulum anahtarı geçersiz.",
        );
      const email = text(req.body.email, "E-posta", 254, true).toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
        fail("Geçerli e-posta adresi girin.");
      const password = text(req.body.password, "Parola", 128, true);
      if (password.length < 12) fail("Parola en az 12 karakter olmalı.");
      const digest = await passwordHash(password);
      const id = randomUUID();
      // Recheck after asynchronous hashing to prevent simultaneous bootstrap requests.
      store.transaction(() => {
        if (store.db.prepare("SELECT id FROM admins LIMIT 1").get())
          throw new ApiError(
            409,
            "ALREADY_CONFIGURED",
            "Yönetici hesabı zaten oluşturulmuş.",
          );
        store.db
          .prepare("INSERT INTO admins VALUES (?,?,?,?)")
          .run(id, email, digest, new Date().toISOString());
        store.db
          .prepare("INSERT INTO admin_security(admin_id) VALUES (?)")
          .run(id);
        store.audit(id, "admin.setup", id);
      });
      bootstrapToken = undefined;
      if (existsSync(bootstrapFile)) unlinkSync(bootstrapFile);
      const token = makeSession(res, id);
      res
        .status(201)
        .json({
          admin: session({ headers: { cookie: `ticket_admin=${token}` } }),
        });
    }),
  );
  const dummyHash = passwordHash(randomBytes(32).toString("hex"));
  app.post(
    "/api/admin/login",
    rateLimit(8, 15 * 60 * 1000),
    asyncRoute(async (req, res) => {
      const email = text(req.body.email, "E-posta", 254, true).toLowerCase(),
        password = text(req.body.password, "Parola", 128, true);
      const admin = store.db
        .prepare("SELECT * FROM admins WHERE email=?")
        .get(email);
      const valid = await passwordMatches(
        password,
        admin?.password_hash ?? (await dummyHash),
      );
      if (!valid)
        throw new ApiError(
          401,
          "INVALID_CREDENTIALS",
          "E-posta veya parola hatalı.",
        );
      if (!admin)
        throw new ApiError(
          401,
          "INVALID_CREDENTIALS",
          "E-posta veya parola hatalı.",
        );
      if (!admin.password_hash.startsWith("argon2id:"))
        store.db
          .prepare("UPDATE admins SET password_hash=? WHERE id=?")
          .run(await passwordHash(password), admin.id);
      const token = makeSession(res, admin.id);
      res.json({
        admin: session({ headers: { cookie: `ticket_admin=${token}` } }),
      });
    }),
  );
  const requirePasswordSession = (req, res, next) => {
    req.admin = session(req);
    if (!req.admin)
      return res
        .status(401)
        .json({
          code: "UNAUTHORIZED",
          message: "Önce parolanızla giriş yapın.",
        });
    next();
  };
  app.post(
    "/api/admin/mfa/enroll",
    rateLimit(5, 15 * 60 * 1000),
    requirePasswordSession,
    (req, res) => {
      if (req.admin.mfaEnabled || req.admin.mfaVerified)
        throw new ApiError(
          409,
          "MFA_ALREADY_ENABLED",
          "İki aşamalı doğrulama zaten etkin.",
        );
      const secret = newTotpSecret();
      store.db
        .prepare(
          "UPDATE session_security SET pending_secret=? WHERE token_hash=?",
        )
        .run(seal(secret, mfaKey, req.admin.id), hash(cookieToken(req)));
      res.json({
        secret,
        uri: `otpauth://totp/${encodeURIComponent(`Cozi Home:${req.admin.email}`)}?secret=${secret}&issuer=Cozi%20Home&algorithm=SHA1&digits=6&period=30`,
      });
    },
  );
  app.post(
    "/api/admin/mfa/verify",
    rateLimit(8, 15 * 60 * 1000),
    requirePasswordSession,
    (req, res) => {
      if (req.admin.mfaVerified)
        throw new ApiError(
          409,
          "MFA_ALREADY_VERIFIED",
          "Oturum zaten doğrulanmış.",
        );
      const security = store.db
        .prepare("SELECT * FROM admin_security WHERE admin_id=?")
        .get(req.admin.id);
      const pending = store.db
        .prepare(
          "SELECT pending_secret FROM session_security WHERE token_hash=?",
        )
        .get(hash(cookieToken(req)));
      const encrypted = security.mfa_secret || pending?.pending_secret;
      const step = encrypted
        ? verifyTotp(
            unseal(encrypted, mfaKey, req.admin.id),
            req.body.code,
            security.last_totp_step,
          )
        : null;
      if (step === null)
        throw new ApiError(
          401,
          "INVALID_MFA_CODE",
          "Doğrulama kodu geçersiz veya daha önce kullanılmış.",
        );
      store.transaction(() => {
        store.db
          .prepare(
            "UPDATE admin_security SET mfa_secret=?,last_totp_step=? WHERE admin_id=?",
          )
          .run(encrypted, step, req.admin.id);
        // Rotate the cookie and invalidate every password-only challenge for this account.
        store.db
          .prepare(
            "DELETE FROM admin_sessions WHERE admin_id=? AND token_hash IN (SELECT token_hash FROM session_security WHERE verified=0)",
          )
          .run(req.admin.id);
        store.audit(
          req.admin.id,
          security.mfa_secret ? "admin.login" : "admin.mfa_enabled",
          req.admin.id,
        );
        const token = makeSession(res, req.admin.id, true);
        res.json({
          admin: session({ headers: { cookie: `ticket_admin=${token}` } }),
        });
      });
    },
  );
  app.post("/api/admin/logout", requirePasswordSession, (req, res) => {
    store.db
      .prepare("DELETE FROM admin_sessions WHERE token_hash=?")
      .run(hash(cookieToken(req)));
    res.clearCookie("ticket_admin", {
      path: "/api/admin",
      httpOnly: true,
      sameSite: "strict",
      secure: secureCookies,
    });
    res.json({ ok: true });
  });
  app.use("/api/admin", rateLimit(120, 60 * 1000));
  app.get("/api/admin/products", requireAdmin, permit("catalog"), (req, res) =>
    res.json({ products: store.products(), categories: store.categories() }),
  );
  const productAudit = (product) => ({
    version: product.version,
    priceInKurus: product.priceInKurus,
    status: product.status,
    variants: product.variants.map((v) => ({
      id: v.id,
      stockQuantity: v.stockQuantity,
    })),
  });
  app.post("/api/admin/products", requireAdmin, permit("catalog"), (req, res) =>
    res.status(201).json(
      store.audited(
        req.admin.id,
        "product.create",
        null,
        () => store.saveProduct(req.body),
        (result) => ({ after: productAudit(result) }),
      ),
    ),
  );
  app.put(
    "/api/admin/products/:id",
    requireAdmin,
    permit("catalog"),
    (req, res) => {
      const before = productAudit(store.product(req.params.id));
      res.json(
        store.audited(
          req.admin.id,
          "product.update",
          req.params.id,
          () => store.saveProduct(req.body, req.params.id),
          (result) => ({ before, after: productAudit(result) }),
        ),
      );
    },
  );
  const saveCategory = (req, res) => {
    const id = text(
      req.params.id || req.body.id,
      "Kategori bağlantısı",
      80,
      true,
    );
    if (id === "all" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id))
      fail("Geçerli kategori bağlantısı girin.");
    const exists = store.categories().some((category) => category.id === id);
    if (exists && !req.params.id)
      throw new ApiError(
        409,
        "DUPLICATE_CATEGORY",
        "Bu kategori bağlantısı kullanılıyor.",
      );
    if (!exists && req.params.id)
      throw new ApiError(404, "NOT_FOUND", "Kategori bulunamadı.");
    const category = {
      id,
      image: imageUrl(req.body.image ?? ""),
      texts: Object.fromEntries(
        languages.map((language) => [
          language,
          {
            name: text(
              req.body.texts?.[language]?.name ?? "",
              "Kategori adı",
              150,
              true,
            ),
            description: text(
              req.body.texts?.[language]?.description ?? "",
              "Kategori açıklaması",
              1000,
            ),
          },
        ]),
      ),
    };
    store.audited(req.admin.id, "category.save", id, () =>
      store.writeCategory(category),
    );
    res.status(req.params.id ? 200 : 201).json(category);
  };
  app.post(
    "/api/admin/categories",
    requireAdmin,
    permit("catalog"),
    saveCategory,
  );
  app.put(
    "/api/admin/categories/:id",
    requireAdmin,
    permit("catalog"),
    saveCategory,
  );
  app.post(
    "/api/admin/uploads",
    requireAdmin,
    permit("catalog"),
    rateLimit(30, 60 * 1000),
    express.raw({
      type: ["image/png", "image/jpeg", "image/webp"],
      limit: "5mb",
    }),
    (req, res) => {
      const bytes = req.body;
      if (!Buffer.isBuffer(bytes) || bytes.length < 12)
        fail("PNG, JPEG veya WebP görseli yükleyin.");
      let extension, mime;
      if (
        bytes
          .subarray(0, 8)
          .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
      ) {
        extension = "png";
        mime = "image/png";
      } else if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) {
        extension = "jpg";
        mime = "image/jpeg";
      } else if (
        bytes.toString("ascii", 0, 4) === "RIFF" &&
        bytes.toString("ascii", 8, 12) === "WEBP"
      ) {
        extension = "webp";
        mime = "image/webp";
      } else fail("Dosya geçerli bir PNG, JPEG veya WebP görseli değil.");
      if (req.get("content-type") !== mime)
        fail("Dosya türü ile görsel içeriği uyuşmuyor.");
      const id = randomUUID(),
        filename = `${id}.${extension}`,
        url = `/uploads/${filename}`;
      writeFileSync(join(dataDirectory, "uploads", filename), bytes, {
        flag: "wx",
      });
      try {
        store.audited(
          req.admin.id,
          "upload.create",
          id,
          () =>
            store.db
              .prepare("INSERT INTO uploads VALUES (?,?,?,?,?,?)")
              .run(
                id,
                url,
                mime,
                bytes.length,
                req.admin.id,
                new Date().toISOString(),
              ),
          { mime, size: bytes.length },
        );
      } catch (error) {
        unlinkSync(join(dataDirectory, "uploads", filename));
        throw error;
      }
      res.status(201).json({ url });
    },
  );
  const receipt = ({ accessToken, ...order }) => order;
  app.get("/api/admin/orders", requireAdmin, permit("orders"), (req, res) =>
    res.json({ orders: store.orders().map(receipt) }),
  );
  app.patch("/api/admin/orders/:id/status", requireAdmin, (req, res) => {
    requirePermission(
      req.admin,
      req.body.status === "cancelled" ? "cancel" : "fulfillment",
    );
    res.json(
      receipt(
        store.audited(req.admin.id, "order.status", req.params.id, () => {
          const updated = store.updateOrderStatus(
            req.params.id,
            req.body.status,
          );
          store.audit(req.admin.id, "order.status_value", req.params.id, {
            status: updated.status,
          });
          return updated;
        }),
      ),
    );
  });
  app.get("/api/admin/audit", requireAdmin, permit("audit"), (req, res) =>
    res.json({
      events: store.db
        .prepare("SELECT * FROM audit_events ORDER BY rowid DESC LIMIT 200")
        .all(),
    }),
  );
  const guestCookieOptions = {
    httpOnly: true,
    secure: secureCookies,
    sameSite: "strict",
    path: "/api",
    maxAge: 7 * 86400000,
  };
  const guestHash = (req) => {
    const token = readCookie(req, "ticket_guest");
    return token
      ? store.db
          .prepare(
            "SELECT token_hash FROM guest_sessions WHERE token_hash=? AND expires_at>?",
          )
          .get(hash(token), Date.now())?.token_hash
      : null;
  };
  app.post("/api/guest/session", rateLimit(30, 60 * 1000), (req, res) => {
    const existing = guestHash(req);
    if (existing) {
      let cart = store.cart(existing);
      if (cart.version === 0) {
        store.db
          .prepare(
            "INSERT OR IGNORE INTO guest_carts (guest_hash, version, import_warnings_json, updated_at) VALUES (?, 1, '[]', ?)",
          )
          .run(existing, new Date().toISOString());
        cart = store.cart(existing);
      }
      return res.status(200).json(cart);
    }
    const token = randomBytes(32).toString("base64url");
    const owner = hash(token);
    const cart = store.createGuestSession(owner, Date.now() + 7 * 86400000);
    res.cookie("ticket_guest", token, guestCookieOptions);
    res.status(201).json(cart);
  });
  app.get("/api/cart", rateLimit(120, 60 * 1000), (req, res) => {
    res.json(store.cart(guestHash(req)));
  });
  app.post("/api/cart/items", rateLimit(60, 60 * 1000), (req, res) => {
    let mintedToken = null;
    const cart = store.addCartItem(guestHash(req), req.body, () => {
      mintedToken = randomBytes(32).toString("base64url");
      const owner = hash(mintedToken);
      store.db
        .prepare(
          "INSERT INTO guest_sessions (token_hash, expires_at) VALUES (?, ?)",
        )
        .run(owner, Date.now() + 7 * 86400000);
      return owner;
    });
    if (mintedToken)
      res.cookie("ticket_guest", mintedToken, guestCookieOptions);
    res.json(cart);
  });
  app.patch(
    "/api/cart/items/:variantId",
    rateLimit(60, 60 * 1000),
    (req, res) => {
      res.json(
        store.updateCartItem(guestHash(req), req.params.variantId, req.body),
      );
    },
  );
  app.delete(
    "/api/cart/items/:variantId",
    rateLimit(60, 60 * 1000),
    (req, res) => {
      res.json(
        store.removeCartItem(guestHash(req), req.params.variantId, req.body),
      );
    },
  );
  app.delete("/api/cart/warnings", rateLimit(30, 60 * 1000), (req, res) => {
    res.json(store.clearImportWarnings(guestHash(req), req.body));
  });
  app.delete("/api/cart", rateLimit(30, 60 * 1000), (req, res) => {
    res.json(store.clearCart(guestHash(req), req.body));
  });
  app.post("/api/cart/import", rateLimit(10, 60 * 1000), (req, res) => {
    res.json(
      store.importCartItems(
        guestHash(req),
        req.body,
        req.get("idempotency-key"),
      ),
    );
  });
  app.post("/api/orders", rateLimit(30, 60 * 1000), (req, res) => {
    if (production)
      return res
        .status(503)
        .json({
          code: "DEMO_CHECKOUT_DISABLED",
          message:
            "Gerçek ödeme entegrasyonu tamamlanana kadar siparişler kapalıdır.",
        });
    const owner = guestHash(req);
    res
      .status(201)
      .json(
        receipt(store.createOrder(req.body, req.get("idempotency-key"), owner)),
      );
  });
  app.get("/api/orders", rateLimit(60, 60 * 1000), (req, res) => {
    const owner = guestHash(req);
    const rows = owner
      ? store.db
          .prepare(
            "SELECT order_id FROM order_owners WHERE guest_hash=? ORDER BY rowid DESC LIMIT 50",
          )
          .all(owner)
      : [];
    res.json({ orders: rows.map((row) => receipt(store.order(row.order_id))) });
  });
  app.post("/api/guest/logout", rateLimit(30, 60 * 1000), (req, res) => {
    const owner = guestHash(req);
    if (owner) store.logoutGuest(owner);
    res.clearCookie("ticket_guest", {
      httpOnly: true,
      secure: secureCookies,
      sameSite: "strict",
      path: "/api",
    });
    res.json({ ok: true });
  });
  app.get("/api/orders/:id", rateLimit(60, 60 * 1000), (req, res) => {
    const owner = guestHash(req);
    if (
      !owner ||
      !store.db
        .prepare(
          "SELECT order_id FROM order_owners WHERE order_id=? AND guest_hash=?",
        )
        .get(req.params.id, owner)
    )
      throw new ApiError(404, "NOT_FOUND", "Sipariş bulunamadı.");
    res.json(receipt(store.order(req.params.id)));
  });
  app.use("/api", (req, res) =>
    res.status(404).json({ code: "NOT_FOUND", message: "İşlem bulunamadı." }),
  );
  app.use((error, req, res, next) => {
    if (error instanceof ApiError)
      return res.status(error.status).json({
        code: error.code,
        message: error.message,
        fields: error.fields,
        ...(error.details ? { details: error.details } : {}),
      });
    if (error.type === "entity.too.large")
      return res.status(413).json({
        code: "FILE_TOO_LARGE",
        message: "Dosya veya istek boyutu çok büyük.",
      });
    if (error instanceof SyntaxError && "body" in error)
      return res
        .status(400)
        .json({ code: "INVALID_JSON", message: "Geçersiz veri biçimi." });
    if (String(error.message).includes("UNIQUE constraint"))
      return res.status(409).json({
        code: "DUPLICATE_VALUE",
        message: "Ürün bağlantısı veya SKU zaten kullanılıyor.",
      });
    console.error(
      JSON.stringify({ event: "api_error", requestId: req.requestId }),
    );
    res.status(500).json({
      code: "SERVER_ERROR",
      message: "İşlem tamamlanamadı. Tekrar deneyin.",
    });
  });
  return { app, store };
}
