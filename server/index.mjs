import "dotenv/config";
import { createServer } from "node:http";
import { resolve } from "node:path";
import express from "express";
import { createApp } from "./app.mjs";

const production = process.env.NODE_ENV === "production";
const port = Number(process.env.PORT || 3000),
  host = process.env.HOST || "127.0.0.1";
const dataDirectory = resolve(process.env.DATA_DIRECTORY || "storage");
const allowedOrigins = process.env.PUBLIC_ORIGIN
  ? [process.env.PUBLIC_ORIGIN]
  : [`http://127.0.0.1:${port}`, `http://localhost:${port}`];
if (production && !process.env.PUBLIC_ORIGIN)
  throw Error("Production requires PUBLIC_ORIGIN (HTTPS origin).");
if (production && !process.env.DATA_DIRECTORY)
  throw Error(
    "Production requires an explicit persistent DATA_DIRECTORY, separate from development/test data.",
  );
if (production && !process.env.PUBLIC_ORIGIN.startsWith("https://"))
  throw Error("Production requires an HTTPS PUBLIC_ORIGIN.");
if (["true", "1"].includes(process.env.TRUST_PROXY))
  throw Error(
    "TRUST_PROXY must name explicit trusted proxy addresses, not all clients.",
  );
const { app, store } = createApp({
  dataDirectory,
  allowedOrigins,
  setupToken: process.env.ADMIN_SETUP_TOKEN,
  secureCookies: production,
  production,
  publicOrigin: process.env.PUBLIC_ORIGIN,
  trustProxy: process.env.TRUST_PROXY || false,
  mfaEncryptionKey: process.env.MFA_ENCRYPTION_KEY,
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
    if (!["/", "/admin", "/prototype-information"].includes(req.path))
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
server.listen(port, host, () => {
  console.log(`Cozi Home: http://${host}:${port}`);
  console.log(`Yönetim: http://${host}:${port}/admin`);
  console.log(`Veritabanı: ${dataDirectory}/ticket.sqlite`);
  if (!store.db.prepare("SELECT id FROM admins LIMIT 1").get())
    console.log(
      `İlk yönetici kurulumu için anahtar: ${dataDirectory}/admin-setup-token.txt (dosyadan okuyun)`,
    );
});
async function shutdown() {
  server.close();
  await vite?.close();
  store.close();
  process.exit(0);
}
process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
