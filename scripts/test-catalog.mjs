import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
export const projectRoot = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "..",
);
export const catalogPath = resolve(projectRoot, "tests/cases.json");
const documentPath = resolve(projectRoot, "docs/testing/TEST_CASES.md");
export function loadCatalog() {
  const catalog = JSON.parse(readFileSync(catalogPath, "utf8"));
  if (
    catalog.version !== 1 ||
    !Array.isArray(catalog.cases) ||
    !catalog.cases.length
  )
    throw Error("Invalid test catalog");
  const ids = new Set();
  for (const c of catalog.cases) {
    if (!/^TC-[A-Z][A-Z0-9]*-\d{3}$/.test(c.id) || ids.has(c.id))
      throw Error(`Invalid/duplicate case ID: ${c.id}`);
    ids.add(c.id);
    if (
      !c.title ||
      !["P0", "P1", "P2"].includes(c.priority) ||
      !["automated", "manual", "blocked"].includes(c.method)
    )
      throw Error(`Invalid definition: ${c.id}`);
    for (const field of [
      "requirements",
      "preconditions",
      "data",
      "steps",
      "expected",
    ])
      if (
        !Array.isArray(c[field]) ||
        !c[field].length ||
        c[field].some((v) => typeof v !== "string" || !v.trim())
      )
        throw Error(`Missing ${field}: ${c.id}`);
    if (c.method === "automated") {
      if (
        !c.automation?.file ||
        c.automation.file.includes("..") ||
        !/^(server|src|scripts)\/[\w./-]+\.(mjs|ts|tsx)$/.test(
          c.automation.file,
        ) ||
        !existsSync(resolve(projectRoot, c.automation.file))
      )
        throw Error(`Invalid automation file: ${c.id}`);
      if (
        c.automation.idPrefix !== c.id &&
        (!Array.isArray(c.automation.names) ||
          !c.automation.names.length ||
          c.automation.names.some((n) => typeof n !== "string" || !n))
      )
        throw Error(`Missing test mapping: ${c.id}`);
    }
    if (c.method === "blocked" && !c.blocker)
      throw Error(`Missing blocker: ${c.id}`);
  }
  return catalog;
}
const pipeSafe = (value) => value.replaceAll("|", "\\|").replaceAll("\n", " ");
export function catalogMarkdown(catalog) {
  const counts = Object.fromEntries(
    ["automated", "manual", "blocked"].map((method) => [
      method,
      catalog.cases.filter((c) => c.method === method).length,
    ]),
  );
  const method = {
    automated: "Otomatik",
    manual: "Manuel — yürütme kanıtı bekliyor",
    blocked: "Blokeli — ön koşul eksik",
  };
  const lines = [
    "# Test case kataloğu",
    "",
    "Kaynak: `tests/cases.json`. Güncellemek için `npm run test:catalog` kullanın. Bu dosya otomatik üretilir.",
    "",
    `Katalog: **${catalog.cases.length} case**; ${counts.automated} otomatik eşleme, ${counts.manual} manuel, ${counts.blocked} blokeli. Bunlar test geçiş sayıları değildir.`,
    "",
    "Bir case, koşum raporunda o dosyadaki ilgili test olayları bulunmadan PASSED sayılmaz. Beklenen sonuç bir başarı iddiası değildir. Alt testler Node test sayısına ayrıca girer; case sayısı ile aynı değildir.",
    "",
    "P0: sipariş/veri/yetki bütünlüğü; P1: temel işlev ve operasyon; P2: sunum/kullanılabilirlik. Gereksinim kimlikleri `docs/WEB_SECURITY_STANDARD.md` bölüm ve madde sırasına bağlıdır. `PLAN-FRAUD` sonraki aşama için önerilen kabul sözleşmesidir.",
    "",
    "| ID | Öncelik | Başlık | Yöntem |",
    "| --- | --- | --- | --- |",
  ];
  for (const c of catalog.cases)
    lines.push(
      `| [${c.id}](#${c.id.toLowerCase()}) | ${c.priority} | ${pipeSafe(c.title)} | ${method[c.method]} |`,
    );
  for (const c of catalog.cases) {
    lines.push(
      "",
      `<a id="${c.id.toLowerCase()}"></a>`,
      "",
      `## ${c.id} — ${c.title}`,
      "",
      `**Öncelik:** ${c.priority} · **Yöntem:** ${method[c.method]}`,
      "",
      `**Gereksinimler:** ${c.requirements.join(", ")}`,
      "",
      "**Ön koşullar:**",
      "",
      ...c.preconditions.map((v) => `- ${v}`),
      "",
      "**Test verisi:**",
      "",
      ...c.data.map((v) => `- ${v}`),
      "",
      "**Adımlar:**",
      "",
      ...c.steps.map((v, i) => `${i + 1}. ${v}`),
      "",
      "**Beklenen sonuç ve değişmemesi gerekenler:**",
      "",
      ...c.expected.map((v) => `- ${v}`),
    );
    if (c.automation)
      lines.push(
        "",
        `**Otomasyon:** \`${c.automation.file}\` — ${c.automation.names ? c.automation.names.map((n) => `\`${n}\``).join("; ") : `\`${c.id} …\``}.`,
        "",
        "**Kanıt:** bu koşumun `case-results.json`, `events.jsonl` ve `junit.xml` dosyaları. Ortak bir otomatik teste eşlenen case'ler bağımsız test sayısı olarak toplanmaz.",
      );
    else
      lines.push(
        "",
        "**Kanıt kaydı:** koşum ID'si, kaynak sürümü/hash, cihaz/tarayıcı, adım bazlı gerçek sonuç, hassas verisiz ekran görüntüsü/istek kimliği, test eden ve hata kaydı. Kanıt olmadan NOT_RUN kalır.",
      );
    if (c.blocker) lines.push("", `**Blokaj:** ${c.blocker}`);
  }
  return lines.join("\n") + "\n";
}
export function checkCatalogDocument(catalog) {
  if (
    !existsSync(documentPath) ||
    readFileSync(documentPath, "utf8") !== catalogMarkdown(catalog)
  )
    throw Error("Test case document is stale. Run npm run test:catalog.");
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  const catalog = loadCatalog();
  if (process.argv.includes("--check")) checkCatalogDocument(catalog);
  else {
    mkdirSync(dirname(documentPath), { recursive: true });
    writeFileSync(documentPath, catalogMarkdown(catalog));
  }
  console.log(
    `Test catalog: ${catalog.cases.length} unique cases; document ${process.argv.includes("--check") ? "verified" : "generated"}.`,
  );
}
