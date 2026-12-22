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
  const selector = page.getByRole("combobox", { name: "Demo senaryosu" });
  await selector.waitFor();
  assert.equal(await selector.inputValue(), "compare");
  const created = page.waitForResponse(response =>
    response.url() === `${origin}/api/demo-payments` && response.status() === 202);
  await page.getByRole("button", { name: "Demo ödemeyi tamamla" }).click();
  await page.getByText(/Analiz bekleniyor/).waitFor();
  const payment = await (await created).json();
  const scored = page.waitForResponse(async response =>
    response.url() === `${origin}/api/demo-payments/${payment.id}` && response.ok() &&
    (await response.json()).state === "scored", { timeout: 240_000 });
  assert.equal(await page.locator("main input, main textarea").count(), 0);
  const worker = spawn("spark-submit", [
    "--master", "local[2]", "fraud_detection_pipeline/demo_batch.py", "score", process.argv[2],
  ], {
    stdio: "inherit",
    env: { ...process.env, DEMO_FRAUD_ORIGIN: origin, DEMO_FRAUD_WORKER_KEY: key },
  });
  const [exitCode] = await once(worker, "exit");
  assert.equal(exitCode, 0, "Spark worker did not complete");
  const result = await (await scored).json();
  assert.equal(result.amountInKurus, payment.amountInKurus);
  assert.equal(result.score, result.comparison.unusual);
  const percent = new Intl.NumberFormat("tr-TR", { style: "percent", maximumSignificantDigits: 5 });
  for (const name of ["routine", "local", "unusual", "frictionless", "longGap", "oneRecent"]) {
    const value = result.comparison[name];
    assert.ok(Number.isFinite(value) && value >= 0 && value <= 1);
    const field = page.getByTestId(`score-${name}`);
    await field.waitFor({ timeout: 25_000 });
    assert.equal(await field.innerText(), percent.format(value));
  }
  await page.getByText(`Model sürümü · ${result.modelVersion}`).waitFor();
  await page.getByRole("button", { name: "Yeni demo ödeme" }).click();
  await selector.waitFor();
  console.log("Mobile checkout displayed all six Spark scores for one cart and model.");
} finally {
  await browser?.close();
  server.kill();
}
