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
import { fileURLToPath } from "node:url";
import { Store, hash } from "./store.mjs";
import { resolveSqliteDatabasePath } from "./database.mjs";
import { imageContentMime, imageMime, localImages } from "./image-storage.mjs";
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

export async function createApp({
  dataDirectory,
  store = null,
  imageStorage,
  setupToken,
  allowedOrigins = ["http://127.0.0.1:3000", "http://localhost:3000"],
  secureCookies = false,
  production = false,
  publicOrigin = allowedOrigins[0],
  trustProxy = false,
  mfaEncryptionKey,
  demoPayments,
} = {}) {
  store ??= await Store.open(resolveSqliteDatabasePath(dataDirectory));
  secureCookies = production || secureCookies;
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", trustProxy);
  app.use(securityHeaders({ production, publicOrigin }));
  mkdirSync(join(dataDirectory, "uploads"), { recursive: true });
  const mfaKey = encryptionKey(dataDirectory, mfaEncryptionKey, production);
  // Packaged prototype photos are also available on a clean installation.
  const seedAssets = new URL("./seed/assets/", import.meta.url);
  for (const filename of imageStorage ? [] : readdirSync(seedAssets)) {
    if (!/^[a-f0-9-]{36}\.png$/.test(filename)) continue;
    const destination = join(dataDirectory, "uploads", filename);
    if (!existsSync(destination))
      copyFileSync(new URL(filename, seedAssets), destination);
  }
  let bootstrapToken = setupToken;
  const bootstrapFile = join(dataDirectory, "admin-setup-token.txt");
  if (!(await store.firstAdmin()) && !bootstrapToken) {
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
        return res.status(415).json({
          code: "JSON_REQUIRED",
          message: "JSON biçiminde veri gönderin.",
        });
      if (!req.body || typeof req.body !== "object" || Array.isArray(req.body))
        return res.status(400).json({
          code: "INVALID_BODY",
          message: "Geçerli bir nesne gönderin.",
        });
    }
    next();
  });
  app.use("/storage", (req, res) =>
    res.status(404).json({ code: "NOT_FOUND", message: "Bulunamadı." }),
  );
  const images = imageStorage ?? localImages(join(dataDirectory, "uploads"));
  async function requireStoredImages(references) {
    if (!imageStorage) return;
    const uploads = [
      ...new Set(
        references.filter(
          (url) =>
            typeof url === "string" && url.trim().startsWith("/uploads/"),
        ),
      ),
    ];
    for (const url of uploads) {
      const name = imageUrl(url).slice("/uploads/".length);
      if (!imageMime(name) || !(await images.get(name)))
        fail("Ürün görseli depoda bulunamadı.", "IMAGE_NOT_FOUND");
    }
  }
  function productImageReferences(body) {
    return [
      ...["primary", "secondary", "lifestyle"].map(
        (role) => body?.images?.[role],
      ),
      ...(Array.isArray(body?.variants)
        ? body.variants.map((variant) => variant?.image)
        : []),
    ];
  }
  // Seed photos are multi-megabyte PNGs; send the packaged WebP copy instead.
  // The copies are small, so read them once instead of on every request.
  const webpPhotos = new Map(
    readdirSync(seedAssets)
      .filter((name) => name.endsWith(".webp"))
      .map((name) => [name, readFileSync(new URL(name, seedAssets))]),
  );
  app.get("/uploads/:filename", (req, res, next) => {
    const { filename } = req.params;
    const webp =
      filename.endsWith(".png") &&
      webpPhotos.get(filename.replace(/png$/, "webp"));
    if (!webp) return next();
    res.vary("Accept");
    if (!req.get("accept")?.includes("image/webp")) return next();
    res.set("Cache-Control", "public, max-age=31536000, immutable");
    res.type("image/webp").send(webp);
  });
  if (imageStorage) {
    const packaged = localImages(fileURLToPath(seedAssets));
    app.get(
      "/uploads/:filename",
      asyncRoute(async (req, res) => {
        const mime = imageMime(req.params.filename);
        let bytes = null;
        let maxAge = 86400;
        if (mime)
          try {
            bytes = await images.get(req.params.filename);
          } catch (error) {
            // Seed photos ship with the app, so an outage need not blank them.
            bytes = await packaged.get(req.params.filename);
            if (!bytes) throw error;
            console.error(
              JSON.stringify({
                event: "image_storage_fallback",
                requestId: req.requestId,
              }),
            );
            maxAge = 300;
          }
        if (!bytes) return res.sendStatus(404);
        res.set("Cache-Control", `public, max-age=${maxAge}`);
        res.type(mime).send(bytes);
      }),
    );
  } else
    app.use(
      "/uploads",
      express.static(join(dataDirectory, "uploads"), {
        dotfiles: "deny",
        index: false,
        maxAge: "1d",
      }),
    );
  const cookieToken = (req) => readCookie(req, "ticket_admin");
  const session = async (req) => {
    const token = cookieToken(req);
    return token ? await store.adminSession(hash(token), Date.now()) : null;
  };
  const requireAdmin = asyncRoute(async (req, res, next) => {
    req.admin = await session(req);
    if (!req.admin)
      return res
        .status(401)
        .json({ code: "UNAUTHORIZED", message: "Yönetici girişi gerekli." });
    if (!req.admin.mfaVerified)
      return res.status(403).json({
        code: "MFA_REQUIRED",
        message: "İki aşamalı doğrulamayı tamamlayın.",
      });
    next();
  });
  const permit = (permission) => (req, res, next) => {
    try {
      requirePermission(req.admin, permission);
      next();
    } catch (error) {
      next(error);
    }
  };
  const persistSession = async (adminId, verified) => {
    const token = randomBytes(32).toString("base64url");
    const tokenHash = hash(token);
    const duration = verified ? sessionDuration : 5 * 60 * 1000;
    await store.pruneAdminSessions(Date.now());
    await store.insertAdminSession(tokenHash, adminId, Date.now() + duration);
    await store.insertSessionSecurity(tokenHash, +verified);
    return token;
  };
  const setAdminCookie = (res, token, verified = false) => {
    res.cookie("ticket_admin", token, {
      httpOnly: true,
      sameSite: "strict",
      secure: secureCookies,
      path: "/api/admin",
      maxAge: verified ? sessionDuration : 5 * 60 * 1000,
    });
  };
  const makeSession = async (res, adminId) => {
    const token = await store.transaction(() => persistSession(adminId, false));
    setAdminCookie(res, token);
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
  app.get(
    "/api/health",
    asyncRoute(async (req, res) => {
      let timeout;
      try {
        const ready = await Promise.race([
          store.health(),
          new Promise((resolve) => {
            timeout = setTimeout(resolve, 2000, null);
          }),
        ]);
        if (ready?.ok === 1)
          return res.json({ ok: true, storage: store.database.kind });
      } catch {
        // Public readiness responses omit driver and connection details.
      } finally {
        clearTimeout(timeout);
      }
      res.status(503).json({ ok: false });
    }),
  );
  app.get(
    "/api/catalog",
    asyncRoute(async (req, res) => res.json(await store.catalog())),
  );
  app.get(
    "/api/admin/session",
    asyncRoute(async (req, res) =>
      res.json({
        admin: (await session(req)) ?? null,
        setupRequired: !(await store.firstAdmin()),
      }),
    ),
  );
  app.post(
    "/api/admin/setup",
    rateLimit(5, 15 * 60 * 1000),
    asyncRoute(async (req, res) => {
      if (await store.firstAdmin())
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
      await store.transaction(async () => {
        if (await store.firstAdmin())
          throw new ApiError(
            409,
            "ALREADY_CONFIGURED",
            "Yönetici hesabı zaten oluşturulmuş.",
          );
        await store.insertAdmin(id, email, digest, new Date().toISOString());
        await store.insertAdminSecurity(id);
        await store.audit(id, "admin.setup", id);
      });
      bootstrapToken = undefined;
      if (existsSync(bootstrapFile)) unlinkSync(bootstrapFile);
      const token = await makeSession(res, id);
      res.status(201).json({
        admin: await session({ headers: { cookie: `ticket_admin=${token}` } }),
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
      const admin = await store.adminByEmail(email);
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
        await store.setAdminPassword(await passwordHash(password), admin.id);
      const token = await makeSession(res, admin.id);
      res.json({
        admin: await session({ headers: { cookie: `ticket_admin=${token}` } }),
      });
    }),
  );
  const requirePasswordSession = asyncRoute(async (req, res, next) => {
    req.admin = await session(req);
    if (!req.admin)
      return res.status(401).json({
        code: "UNAUTHORIZED",
        message: "Önce parolanızla giriş yapın.",
      });
    next();
  });
  app.post(
    "/api/admin/mfa/enroll",
    rateLimit(5, 15 * 60 * 1000),
    requirePasswordSession,
    asyncRoute(async (req, res) => {
      if (req.admin.mfaEnabled || req.admin.mfaVerified)
        throw new ApiError(
          409,
          "MFA_ALREADY_ENABLED",
          "İki aşamalı doğrulama zaten etkin.",
        );
      const secret = newTotpSecret();
      await store.setPendingMfa(
        seal(secret, mfaKey, req.admin.id),
        hash(cookieToken(req)),
      );
      res.json({
        secret,
        uri: `otpauth://totp/${encodeURIComponent(`Cozi Home:${req.admin.email}`)}?secret=${secret}&issuer=Cozi%20Home&algorithm=SHA1&digits=6&period=30`,
      });
    }),
  );
  app.post(
    "/api/admin/mfa/verify",
    rateLimit(8, 15 * 60 * 1000),
    requirePasswordSession,
    asyncRoute(async (req, res) => {
      const token = await store.transaction(async () => {
        const admin = await session(req);
        if (!admin || admin.mfaVerified) {
          throw new ApiError(
            401,
            "INVALID_MFA_CODE",
            "Doğrulama oturumu geçersiz veya kullanılmış.",
          );
        }
        const security = await store.adminSecurity(admin.id);
        const pending = await store.pendingMfa(hash(cookieToken(req)));
        const encrypted = security.mfa_secret || pending?.pending_secret;
        const step = encrypted
          ? verifyTotp(
              unseal(encrypted, mfaKey, admin.id),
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
        await store.setAdminMfa(encrypted, step, admin.id);
        await store.deleteUnverifiedSessions(admin.id);
        await store.audit(
          admin.id,
          security.mfa_secret ? "admin.login" : "admin.mfa_enabled",
          admin.id,
        );
        return persistSession(admin.id, true);
      });
      setAdminCookie(res, token, true);
      res.json({
        admin: await session({ headers: { cookie: "ticket_admin=" + token } }),
      });
    }),
  );
  app.post(
    "/api/admin/logout",
    requirePasswordSession,
    asyncRoute(async (req, res) => {
      await store.deleteAdminSession(hash(cookieToken(req)));
      res.clearCookie("ticket_admin", {
        path: "/api/admin",
        httpOnly: true,
        sameSite: "strict",
        secure: secureCookies,
      });
      res.json({ ok: true });
    }),
  );
  app.use("/api/admin", rateLimit(120, 60 * 1000));
  app.get(
    "/api/admin/products",
    requireAdmin,
    permit("catalog"),
    asyncRoute(async (req, res) =>
      res.json({
        products: await store.products(),
        categories: await store.categories(),
      }),
    ),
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
  app.post(
    "/api/admin/products",
    requireAdmin,
    permit("catalog"),
    asyncRoute(async (req, res) => {
      await requireStoredImages(productImageReferences(req.body));
      res.status(201).json(
        await store.audited(
          req.admin.id,
          "product.create",
          null,
          () => store.saveProduct(req.body),
          (result) => ({ after: productAudit(result) }),
        ),
      );
    }),
  );
  app.put(
    "/api/admin/products/:id",
    requireAdmin,
    permit("catalog"),
    asyncRoute(async (req, res) => {
      await requireStoredImages(productImageReferences(req.body));
      let before;
      res.json(
        await store.audited(
          req.admin.id,
          "product.update",
          req.params.id,
          async () => {
            before = productAudit(await store.product(req.params.id));
            return store.saveProduct(req.body, req.params.id);
          },
          (result) => ({ before, after: productAudit(result) }),
        ),
      );
    }),
  );
  const saveCategory = asyncRoute(async (req, res) => {
    const id = text(
      req.params.id || req.body.id,
      "Kategori bağlantısı",
      80,
      true,
    );
    if (id === "all" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id))
      fail("Geçerli kategori bağlantısı girin.");
    const exists = (await store.categories()).some(
      (category) => category.id === id,
    );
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
    await requireStoredImages([category.image]);
    await store.audited(
      req.admin.id,
      "category.save",
      id,
      async () => await store.writeCategory(category),
    );
    res.status(req.params.id ? 200 : 201).json(category);
  });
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
    asyncRoute(async (req, res) => {
      const bytes = req.body;
      if (!Buffer.isBuffer(bytes) || bytes.length < 12)
        fail("PNG, JPEG veya WebP görseli yükleyin.");
      const mime = imageContentMime(bytes);
      if (!mime) fail("Dosya geçerli bir PNG, JPEG veya WebP görseli değil.");
      const extension = mime === "image/jpeg" ? "jpg" : mime.slice(6);
      if (req.get("content-type") !== mime)
        fail("Dosya türü ile görsel içeriği uyuşmuyor.");
      const id = randomUUID(),
        filename = `${id}.${extension}`,
        url = `/uploads/${filename}`;
      await images.put(filename, bytes);
      try {
        await store.audited(
          req.admin.id,
          "upload.create",
          id,
          async () =>
            await store.insertUpload(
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
        try {
          if (!(await store.uploadById(id))) await images.remove(filename);
        } catch {
          console.error(
            JSON.stringify({
              event: "upload_cleanup_pending",
              requestId: req.requestId,
            }),
          );
        }
        throw error;
      }
      res.status(201).json({ url });
    }),
  );
  const receipt = ({ accessToken, ...order }) => order;
  app.get(
    "/api/admin/orders",
    requireAdmin,
    permit("orders"),
    asyncRoute(async (req, res) =>
      res.json({ orders: (await store.orders()).map(receipt) }),
    ),
  );
  app.patch(
    "/api/admin/orders/:id/status",
    requireAdmin,
    asyncRoute(async (req, res) => {
      requirePermission(
        req.admin,
        req.body.status === "cancelled" ? "cancel" : "fulfillment",
      );
      res.json(
        receipt(
          await store.audited(
            req.admin.id,
            "order.status",
            req.params.id,
            async () => {
              const updated = await store.updateOrderStatus(
                req.params.id,
                req.body.status,
              );
              await store.audit(
                req.admin.id,
                "order.status_value",
                req.params.id,
                {
                  status: updated.status,
                },
              );
              return updated;
            },
          ),
        ),
      );
    }),
  );
  app.get(
    "/api/admin/audit",
    requireAdmin,
    permit("audit"),
    asyncRoute(async (req, res) =>
      res.json({
        events: await store.auditEvents(),
      }),
    ),
  );
  const guestCookieOptions = {
    httpOnly: true,
    secure: secureCookies,
    sameSite: "strict",
    path: "/api",
    maxAge: 7 * 86400000,
  };
  const guestHash = async (req) => {
    const token = readCookie(req, "ticket_guest");
    return token
      ? (await store.activeGuest(hash(token), Date.now()))?.guest_hash
      : null;
  };
  app.get("/api/demo-payments/config", (_req, res) =>
    res.json({ enabled: Boolean(demoPayments), localCheckout: !production }),
  );
  demoPayments?.install(app, { store, guestHash, rateLimit, asyncRoute });
  app.post(
    "/api/guest/session",
    rateLimit(30, 60 * 1000),
    asyncRoute(async (req, res) => {
      const existing = await guestHash(req);
      if (existing) {
        let cart = await store.cart(existing);
        if (cart.version === 0) {
          await store.ensureGuestCart(existing, new Date().toISOString());
          cart = await store.cart(existing);
        }
        return res.status(200).json(cart);
      }
      const token = randomBytes(32).toString("base64url");
      const owner = hash(token);
      const cart = await store.createGuestSession(
        owner,
        Date.now() + 7 * 86400000,
      );
      res.cookie("ticket_guest", token, guestCookieOptions);
      res.status(201).json(cart);
    }),
  );
  app.get(
    "/api/cart",
    rateLimit(120, 60 * 1000),
    asyncRoute(async (req, res) => {
      res.json(await store.cart(await guestHash(req)));
    }),
  );
  app.post(
    "/api/cart/items",
    rateLimit(60, 60 * 1000),
    asyncRoute(async (req, res) => {
      let mintedToken = null;
      const cart = await store.addCartItem(
        await guestHash(req),
        req.body,
        async () => {
          mintedToken = randomBytes(32).toString("base64url");
          const owner = hash(mintedToken);
          await store.insertGuestSession(owner, Date.now() + 7 * 86400000);
          return owner;
        },
      );
      if (mintedToken)
        res.cookie("ticket_guest", mintedToken, guestCookieOptions);
      res.json(cart);
    }),
  );
  app.patch(
    "/api/cart/items/:variantId",
    rateLimit(60, 60 * 1000),
    asyncRoute(async (req, res) => {
      res.json(
        await store.updateCartItem(
          await guestHash(req),
          req.params.variantId,
          req.body,
        ),
      );
    }),
  );
  app.delete(
    "/api/cart/items/:variantId",
    rateLimit(60, 60 * 1000),
    asyncRoute(async (req, res) => {
      res.json(
        await store.removeCartItem(
          await guestHash(req),
          req.params.variantId,
          req.body,
        ),
      );
    }),
  );
  app.delete(
    "/api/cart/warnings",
    rateLimit(30, 60 * 1000),
    asyncRoute(async (req, res) => {
      res.json(await store.clearImportWarnings(await guestHash(req), req.body));
    }),
  );
  app.delete(
    "/api/cart",
    rateLimit(30, 60 * 1000),
    asyncRoute(async (req, res) => {
      res.json(await store.clearCart(await guestHash(req), req.body));
    }),
  );
  app.post(
    "/api/cart/import",
    rateLimit(10, 60 * 1000),
    asyncRoute(async (req, res) => {
      res.json(
        await store.importCartItems(
          await guestHash(req),
          req.body,
          req.get("idempotency-key"),
        ),
      );
    }),
  );
  app.post(
    "/api/orders",
    rateLimit(30, 60 * 1000),
    asyncRoute(async (req, res) => {
      if (production)
        return res.status(503).json({
          code: "DEMO_CHECKOUT_DISABLED",
          message:
            "Gerçek ödeme entegrasyonu tamamlanana kadar siparişler kapalıdır.",
        });
      const owner = await guestHash(req);
      res
        .status(201)
        .json(
          receipt(
            await store.createOrder(
              req.body,
              req.get("idempotency-key"),
              owner,
            ),
          ),
        );
    }),
  );
  app.get(
    "/api/orders",
    rateLimit(60, 60 * 1000),
    asyncRoute(async (req, res) => {
      const owner = await guestHash(req);
      const rows = owner ? await store.guestOrderIds(owner) : [];
      res.json({
        orders: await Promise.all(
          rows.map(async (row) => receipt(await store.order(row.order_id))),
        ),
      });
    }),
  );
  app.post(
    "/api/guest/logout",
    rateLimit(30, 60 * 1000),
    asyncRoute(async (req, res) => {
      const owner = await guestHash(req);
      if (owner) await store.logoutGuest(owner);
      res.clearCookie("ticket_guest", {
        httpOnly: true,
        secure: secureCookies,
        sameSite: "strict",
        path: "/api",
      });
      res.json({ ok: true });
    }),
  );
  app.get(
    "/api/orders/:id",
    rateLimit(60, 60 * 1000),
    asyncRoute(async (req, res) => {
      const owner = await guestHash(req);
      if (!owner || !(await store.guestOwnsOrder(req.params.id, owner)))
        throw new ApiError(404, "NOT_FOUND", "Sipariş bulunamadı.");
      res.json(receipt(await store.order(req.params.id)));
    }),
  );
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
