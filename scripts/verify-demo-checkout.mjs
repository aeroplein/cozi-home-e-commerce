import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { mkdtemp } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const require = createRequire(join(process.env.DEMO_BROWSER_TOOLS, "package.json"));
const { chromium } = require("playwright");
const origin = "http://127.0.0.1:4317";
const key = randomBytes(32).toString("base64url");
const directory = await mkdtemp(join(tmpdir(), "cozi-browser-demo-"));
const server = spawn(process.execPath, ["server/index.mjs"], {
  stdio: "ignore",
  env: {
    ...process.env, NODE_ENV: "development", HOST: "127.0.0.1", PORT: "4317",
    DATA_DIRECTORY: directory, DATABASE_BACKEND: "sqlite", IMAGE_STORAGE_BACKEND: "local",
    DEMO_FRAUD_ENABLED: "true", DEMO_FRAUD_WORKER_KEY: key,
  },
});
let browser;
try {
  let ready = false;
  for (let i = 0; i < 50 && !ready; i++) {
    if (server.exitCode !== null) break;
    ready = await fetch(`${origin}/api/health`, { signal: AbortSignal.timeout(1000) })
      .then((response) => response.ok, () => false);
    if (!ready) await delay(200);
  }
  assert.ok(ready, "Demo store did not start");
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await page.goto(origin);
  await page.getByRole("button", { name: "Detayı incele" }).click();
  await page.getByRole("button", { name: /Sepete Ekle/ }).click();
  await page.getByRole("button", { name: "Siparişi Tamamla" }).click();
  await page.getByRole("button", { name: "Demo ödemeyi tamamla" }).click();
  await page.getByText(/Analiz bekleniyor/).waitFor();
  assert.equal(await page.locator("main input, main textarea").count(), 0);
  const worker = spawn("spark-submit", [
    "--master", "local[2]", "fraud_detection_pipeline/demo_batch.py", "score", process.argv[2],
  ], {
    stdio: "inherit",
    env: { ...process.env, DEMO_FRAUD_ORIGIN: origin, DEMO_FRAUD_WORKER_KEY: key },
  });
  const [exitCode] = await once(worker, "exit");
  assert.equal(exitCode, 0, "Spark worker did not complete");
  await page.getByText(/Sentetik demo risk skoru.*%/).waitFor({ timeout: 25_000 });
  console.log("Mobile checkout displayed the Spark score from the batch worker.");
} finally {
  await browser?.close();
  server.kill();
}
