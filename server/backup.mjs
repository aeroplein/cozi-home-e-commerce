import "dotenv/config";
import { DatabaseSync, backup } from "node:sqlite";
import {
  mkdirSync,
  existsSync,
  copyFileSync,
  readdirSync,
  writeFileSync,
  constants,
} from "node:fs";
import { resolve, join } from "node:path";
import { randomUUID } from "node:crypto";

const directory = resolve(process.env.DATA_DIRECTORY || "storage");
const source = join(directory, "ticket.sqlite");
if (!existsSync(source))
  throw Error("Veritabanı bulunamadı. Önce sunucuyu başlatın.");
const target = join(
  directory,
  "backups",
  new Date().toISOString().replaceAll(":", "-") +
    "-" +
    randomUUID().slice(0, 8),
);
mkdirSync(target, { recursive: true, mode: 0o700 });
const db = new DatabaseSync(source, { readOnly: true });
try {
  await backup(db, join(target, "ticket.sqlite"));
} finally {
  db.close();
}
// Uploaded names are immutable. Copying after the database snapshot preserves referenced files.
mkdirSync(join(target, "uploads"), { recursive: true });
let imageCount = 0;
if (existsSync(join(directory, "uploads")))
  for (const entry of readdirSync(join(directory, "uploads"), {
    withFileTypes: true,
  })) {
    if (!entry.isFile() || !/^[-a-f0-9]+\.(png|jpg|webp)$/.test(entry.name))
      continue;
    copyFileSync(
      join(directory, "uploads", entry.name),
      join(target, "uploads", entry.name),
      constants.COPYFILE_EXCL,
    );
    imageCount++;
  }
writeFileSync(
  join(target, "manifest.json"),
  JSON.stringify(
    {
      completed: true,
      createdAt: new Date().toISOString(),
      database: "ticket.sqlite",
      imageCount,
    },
    null,
    2,
  ) + "\n",
);
console.log(`Veritabanı ve görseller yedeklendi: ${target}`);
