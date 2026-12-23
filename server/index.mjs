import "dotenv/config";
import { createServer } from "node:http";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import express from "express";
import { createApp } from "./app.mjs";
import { isStorePath } from "../shared/routes.mjs";
import { Store } from "./store.mjs";
import { sqliteBackend, tursoBackend } from "./database.mjs";
import { openDemoPayments } from "./demo-payments.mjs";
import { supabaseImages } from "./image-storage.mjs";

const production = process.env.NODE_ENV === "production";
const port = Number(process.env.PORT || 3000),
  host = process.env.HOST || "127.0.0.1";
const databaseKind = process.env.DATABASE_BACKEND ?? "sqlite";
const imageKind = process.env.IMAGE_STORAGE_BACKEND ?? "local";
if (
  !["sqlite", "turso"].includes(databaseKind) ||
  !["local", "supabase"].includes(imageKind)
)
  throw Error("Unknown database or image storage backend.");
if ((databaseKind === "turso") !== (imageKind === "supabase"))
  throw Error("Configure Turso and persistent image storage together.");
const local = databaseKind === "sqlite";
const dataDirectory = resolve(
  process.env.DATA_DIRECTORY ||
    (local ? "storage" : join(tmpdir(), "cozi-runtime")),
);
const allowedOrigins = process.env.PUBLIC_ORIGIN
  ? [process.env.PUBLIC_ORIGIN]
  : [`http://127.0.0.1:${port}`, `http://localhost:${port}`];
if (production && !process.env.PUBLIC_ORIGIN)
  throw Error("Production requires PUBLIC_ORIGIN (HTTPS origin).");
if (production && local && !process.env.DATA_DIRECTORY)
  throw Error(
    "Production requires an explicit persistent DATA_DIRECTORY, separate from development/test data.",
  );
if (production && !process.env.PUBLIC_ORIGIN.startsWith("https://"))
  throw Error("Production requires an HTTPS PUBLIC_ORIGIN.");
if (["true", "1"].includes(process.env.TRUST_PROXY))
  throw Error(
    "TRUST_PROXY must name explicit trusted proxy addresses, not all clients.",
  );
const renderFreeProxy = process.env.RENDER_FREE_PROXY === "true";
if (renderFreeProxy && (!production || process.env.RENDER !== "true" || process.env.TRUST_PROXY))
  throw Error("RENDER_FREE_PROXY is supported only on Render Free without TRUST_PROXY.");
const imageStorage = local
  ? undefined
  : supabaseImages({
      url: process.env.SUPABASE_URL,
      key: process.env.SUPABASE_SECRET_KEY,
      bucket: process.env.SUPABASE_STORAGE_BUCKET,
    });
if (!local && production && !process.env.ADMIN_SETUP_TOKEN)
  throw Error("Cloud production requires a server-side ADMIN_SETUP_TOKEN.");
const configuredStore = local
  ? undefined
  : await Store.open(undefined, {
      seed: false,
      backend: await tursoBackend({
        url: process.env.TURSO_DATABASE_URL,
        authToken: process.env.TURSO_AUTH_TOKEN,
      }),
    }).catch((error) => {
      const stages = new Set(["transaction", "foreign_keys", "schema", "schema_version_read", "schema_file_read", "schema_script", "schema_version_write", "setup"]);
      const stage = stages.has(error.initializationStage) ? error.initializationStage : "connection";
      const codes = new Set(["URL_INVALID", "AUTH_ERROR", "SQLITE_AUTH", "SQLITE_ERROR", "SERVER_ERROR", "FETCH_ERROR", "TRANSACTION_CLOSED"]);
      const code = codes.has(error.code) ? error.code : "UNKNOWN";
      console.error(JSON.stringify({ event: "database_initialization_failed", stage, code }));
      throw Error("Turso database initialization failed.");
    });
const demoEnabled = process.env.DEMO_FRAUD_ENABLED === "true";
const demoUrl = process.env.DEMO_TURSO_DATABASE_URL;
if (demoEnabled && production && (!demoUrl ||
    URL.parse(demoUrl)?.host === URL.parse(process.env.TURSO_DATABASE_URL || "")?.host))
  throw Error("Demo payments require a separate Turso database.");
const demoPayments = demoEnabled ? await openDemoPayments(
  production ? await tursoBackend({ url: demoUrl, authToken: process.env.DEMO_TURSO_AUTH_TOKEN })
    : sqliteBackend(join(dataDirectory, "demo-payments.sqlite")),
  process.env.DEMO_FRAUD_WORKER_KEY,
) : undefined;
const { app, store } = await createApp({
  dataDirectory,
  store: configuredStore,
  imageStorage,
  allowedOrigins,
  setupToken: process.env.ADMIN_SETUP_TOKEN,
  secureCookies: production,
  production,
  publicOrigin: process.env.PUBLIC_ORIGIN,
  trustProxy: renderFreeProxy ? 1 : process.env.TRUST_PROXY || false,
  mfaEncryptionKey: process.env.MFA_ENCRYPTION_KEY,
  demoPayments,
});
const server = createServer(app);
let vite;
if (!production) {
  const { createServer: createViteServer } = await import("vite");
  vite = await createViteServer({
    server: {
      middlewareMode: true,
      hmr: process.env.DISABLE_HMR === "true" ? false : { server },
    },
    appType: "spa",
  });
  app.use(vite.middlewares);
} else {
  app.use(express.static(resolve("dist")));
  app.get("/robots.txt", (req, res) =>
    res.type("text").send("User-agent: *\nDisallow: /\n"),
  );
  app.use((req, res, next) => {
    if (
      !isStorePath(req.path) &&
      !["/admin", "/prototype-information"].includes(req.path)
    )
      return res
        .status(404)
        .type("html")
        .send(
          '<!doctype html><html lang="tr"><meta charset="utf-8"><title>Sayfa bulunamadı</title><h1>Sayfa bulunamadı</h1><a href="/">Mağazaya dön</a></html>',
        );
    next();
  });
  app.get("*", (req, res) => res.sendFile(resolve("dist/index.html")));
}
server.requestTimeout = 30000;
server.headersTimeout = 15000;
server.keepAliveTimeout = 5000;
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  console.error(
    JSON.stringify({ event: "page_error", requestId: req.requestId }),
  );
  res
    .status(500)
    .type("html")
    .send(
      '<!doctype html><html lang="tr"><meta charset="utf-8"><title>İşlem tamamlanamadı</title><h1>İşlem tamamlanamadı</h1><p>Lütfen tekrar deneyin.</p><a href="/">Mağazaya dön</a></html>',
    );
});
const setupRequired = !(await store.firstAdmin());
server.listen(port, host, () => {
  console.log(`Cozi Home: http://${host}:${port}`);
  console.log(`Yönetim: http://${host}:${port}/admin`);
  console.log(`Veritabanı: ${store.database.kind}`);
  if (setupRequired && !process.env.ADMIN_SETUP_TOKEN)
    console.log(
      `İlk yönetici kurulumu için anahtar: ${dataDirectory}/admin-setup-token.txt (dosyadan okuyun)`,
    );
});
async function shutdown() {
  server.close();
  await vite?.close();
  store.close();
  demoPayments?.close();
  process.exit(0);
}
process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
