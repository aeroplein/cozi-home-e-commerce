import { spawn } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  readdirSync,
  existsSync,
} from "node:fs";
import { resolve, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import {
  projectRoot,
  catalogPath,
  loadCatalog,
  checkCatalogDocument,
} from "./test-catalog.mjs";
import { caseResults, automatedRunStatus } from "./test-evidence.mjs";

const catalog = loadCatalog();
checkCatalogDocument(catalog);
const files = [
  "src/utils/pricing.test.ts",
  "src/utils/cart.test.ts",
  "src/utils/routes.test.ts",
  "src/i18n/i18n.test.tsx",
  "server/database.test.mjs",
  "server/commerce.test.mjs",
  "server/security.test.mjs",
  "server/cart.test.mjs",
  "server/demo-payments.test.mjs",
  "server/cloud-storage.test.mjs",
  "server/acceptance.test.mjs",
  "scripts/test-evidence.test.mjs",
];
const runId =
  new Date().toISOString().replaceAll(":", "-") +
  "-" +
  randomUUID().slice(0, 8);
const resultRoot = resolve(projectRoot, "test-results"),
  directory = join(resultRoot, runId);
mkdirSync(directory, { recursive: true });
function fingerprints() {
  const paths = [
    "package.json",
    "package-lock.json",
    "tsconfig.json",
    "vite.config.ts",
    "index.html",
  ];
  function visit(path) {
    for (const entry of readdirSync(resolve(projectRoot, path), {
      withFileTypes: true,
    })) {
      const candidate = `${path}/${entry.name}`;
      if (entry.isDirectory()) visit(candidate);
      else if (/\.(mjs|ts|tsx|css|sql|json)$/.test(entry.name))
        paths.push(candidate);
    }
  }
  for (const root of ["src", "server", "shared", "scripts", "tests"])
    visit(root);
  return Object.fromEntries(
    paths.sort().map((path) => [
      path,
      createHash("sha256")
        .update(readFileSync(resolve(projectRoot, path)))
        .digest("hex"),
    ]),
  );
}
const before = fingerprints(),
  startedAt = new Date().toISOString();
writeFileSync(join(directory, "case-catalog.json"), readFileSync(catalogPath));
const args = [
  "--import",
  "tsx",
  "--test",
  "--test-timeout=60000",
  "--test-reporter=spec",
  "--test-reporter-destination=stdout",
  "--test-reporter=junit",
  `--test-reporter-destination=${join(directory, "junit.xml")}`,
  "--test-reporter=./scripts/json-reporter.mjs",
  `--test-reporter-destination=${join(directory, "events.jsonl")}`,
  ...files,
];
const child = spawn(process.execPath, args, {
  cwd: projectRoot,
  env: { ...process.env, NODE_ENV: "test", FORCE_COLOR: "0" },
  stdio: ["ignore", "pipe", "pipe"],
});
let output = "",
  stderr = "",
  launchError;
child.stdout.on("data", (chunk) => {
  output += chunk;
  process.stdout.write(chunk);
});
child.stderr.on("data", (chunk) => {
  stderr += chunk;
  process.stderr.write(chunk);
});
const { code, signal } = await new Promise((resolveDone) => {
  child.once("error", (error) => {
    launchError = error.code;
  });
  child.once("close", (code, signal) => resolveDone({ code, signal }));
});
writeFileSync(join(directory, "output.log"), output + stderr);
const evidencePath = join(directory, "events.jsonl");
let evidence = [],
  evidenceError;
try {
  evidence = readFileSync(evidencePath, "utf8")
    .trim()
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line));
} catch {
  evidenceError = "Missing or invalid structured test evidence";
}
const normalizeFile = (file) =>
  file
    ? relative(
        projectRoot,
        file.startsWith("file:")
          ? fileURLToPath(file)
          : resolve(projectRoot, file),
      ).replaceAll("\\", "/")
    : null;
const events = evidence
  .filter((e) => e.type === "result")
  .map((e) => ({ ...e, file: normalizeFile(e.file) }));
const summary =
  evidence.filter((e) => e.type === "summary" && !e.file).at(-1) ?? null;
const cases = caseResults(catalog, events),
  after = fingerprints();
const inputsUnchanged = JSON.stringify(before) === JSON.stringify(after);
const artifactsPresent =
  !evidenceError &&
  existsSync(join(directory, "junit.xml")) &&
  readFileSync(join(directory, "junit.xml"), "utf8").includes("<testsuites");
const status = automatedRunStatus({
  exitCode: code,
  summary,
  cases,
  inputsUnchanged,
  artifactsPresent,
});
const result = {
  runId,
  startedAt,
  finishedAt: new Date().toISOString(),
  timezone: "UTC (Istanbul: Europe/Istanbul)",
  nodeVersion: process.version,
  platform: process.platform,
  command: ["node", ...args],
  files,
  sourceHashes: before,
  inputsUnchanged,
  childExitCode: code,
  signal,
  launchError,
  evidenceError,
  automatedStatus: status,
  productionReady: false,
  summary: summary?.counts ?? null,
  cases,
};
writeFileSync(
  join(directory, "case-results.json"),
  JSON.stringify(result, null, 2) + "\n",
);
const counts = Object.fromEntries(
  ["PASSED", "FAILED", "INCONCLUSIVE", "NOT_RUN", "BLOCKED"].map((s) => [
    s,
    cases.filter((c) => c.status === s).length,
  ]),
);
const table = cases
  .map((c) => `| ${c.id} | ${c.priority} | ${c.method} | ${c.status} |`)
  .join("\n");
writeFileSync(
  join(directory, "REPORT.md"),
  `# Test execution report\n\nRun: ${runId}\n\nAutomated checks: **${status}**. Production approval: **not granted**. Manual and blocked cases are not passes.\n\nNode test counts (including nested/parent tests): ${JSON.stringify(result.summary)}\n\nCatalog case counts: ${JSON.stringify(counts)}\n\nSource unchanged during run: ${inputsUnchanged}. Node ${process.version}, ${process.platform}. Timestamps in UTC.\n\nEvidence: [case-results.json](case-results.json), [events.jsonl](events.jsonl), [JUnit XML](junit.xml), [output](output.log), [catalog snapshot](case-catalog.json).\n\n| Case | Priority | Method | Result |\n| --- | --- | --- | --- |\n${table}\n`,
);
writeFileSync(
  join(resultRoot, "latest.json"),
  JSON.stringify(
    {
      runId,
      directory: relative(projectRoot, directory).replaceAll("\\", "/"),
      automatedStatus: status,
      productionReady: false,
    },
    null,
    2,
  ) + "\n",
);
console.log(
  `\nAutomated checks: ${status}; catalog cases: ${JSON.stringify(counts)}\nReport: ${join(directory, "REPORT.md")}`,
);
process.exitCode = status === "PASSED" ? 0 : 1;
