// Start an isolated checkout and Spark worker together. No cloud credentials or .env required.
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { access, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline";

const model = resolve(process.argv[2] || "storage/demo-model");
for (const file of ["manifest.json", "model", "calibrator"]) await access(join(model, file));
const port = Number(process.env.PORT || 3000);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw Error("Invalid local port.");
const origin = `http://127.0.0.1:${port}`;
const key = randomBytes(32).toString("base64url");
const server = spawn(process.execPath, ["server/index.mjs"], {
  stdio: ["ignore", "pipe", "inherit"],
  env: {
    PATH: process.env.PATH, HOME: process.env.HOME, DOTENV_CONFIG_PATH: "/dev/null",
    NODE_ENV: "development", HOST: "127.0.0.1", PORT: String(port),
    DATA_DIRECTORY: await mkdtemp(join(tmpdir(), "cozi-checkout-")),
    DEMO_FRAUD_ENABLED: "true", DEMO_FRAUD_WORKER_KEY: key,
    DATABASE_BACKEND: "sqlite", IMAGE_STORAGE_BACKEND: "local",
  },
});
let worker;
function stop() {
  worker?.kill();
  server.kill();
}
process.once("SIGINT", stop);
process.once("SIGTERM", stop);
server.once("exit", (code) => {
  worker?.kill();
  if (code) process.exitCode = code;
});
// Wait for this server to bind before sending a worker credential to the port.
for await (const line of createInterface({ input: server.stdout })) {
  console.log(line);
  if (worker || line !== `Cozi Home: ${origin}`) continue;
  worker = spawn("spark-submit", [
    "--master", "local[2]", "--conf", "spark.ui.enabled=false",
    "fraud_detection_pipeline/demo_batch.py", "score", model, "--watch-local",
  ], {
    stdio: "inherit",
    env: { ...process.env, SPARK_LOCAL_IP: "127.0.0.1", DEMO_FRAUD_ORIGIN: origin, DEMO_FRAUD_WORKER_KEY: key },
  });
  worker.once("error", () => {
    console.error("Cannot start spark-submit. Check the Spark installation.");
    process.exitCode = 1;
    stop();
  });
  worker.once("exit", (code) => {
    if (code) process.exitCode = code;
    server.kill();
  });
}
