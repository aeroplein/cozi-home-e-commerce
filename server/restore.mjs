import { DatabaseSync } from "node:sqlite";
import {
  constants,
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
} from "node:fs";
import { resolve, join } from "node:path";
import { pathToFileURL } from "node:url";
import {
  DATABASE_FILENAME,
  SUPPORTED_BACKUP_DATABASES,
} from "./database.mjs";

export function restoreBackup(sourceDirectory, targetDirectory) {
  const source = resolve(sourceDirectory),
    target = resolve(targetDirectory);
  if (existsSync(target))
    throw Error(
      "Geri yükleme yalnızca yeni, var olmayan bir hedef dizine yapılabilir.",
    );
  const manifest = JSON.parse(
    readFileSync(join(source, "manifest.json"), "utf8"),
  );
  if (
    manifest.completed !== true ||
    !SUPPORTED_BACKUP_DATABASES.includes(manifest.database) ||
    !Number.isSafeInteger(manifest.imageCount) ||
    manifest.imageCount < 0
  )
    throw Error("Yedek manifesti geçersiz.");
  const database = join(source, manifest.database);
  if (!lstatSync(database).isFile() || lstatSync(database).isSymbolicLink())
    throw Error("Geçersiz yedek veritabanı.");
  const db = new DatabaseSync(database, { readOnly: true });
  try {
    if (
      db.prepare("PRAGMA integrity_check").get().integrity_check !== "ok" ||
      db.prepare("PRAGMA foreign_key_check").all().length
    )
      throw Error("Yedek bütünlük kontrolü başarısız.");
  } finally {
    db.close();
  }
  const uploadDirectory = join(source, "uploads");
  if (
    !lstatSync(uploadDirectory).isDirectory() ||
    lstatSync(uploadDirectory).isSymbolicLink()
  )
    throw Error("Geçersiz görsel yedek dizini.");
  const images = readdirSync(uploadDirectory, { withFileTypes: true });
  if (
    images.length !== manifest.imageCount ||
    images.some(
      (e) => !e.isFile() || !/^[-a-f0-9]+\.(png|jpg|webp)$/.test(e.name),
    )
  )
    throw Error("Yedek görsel sayısı veya dosya türü geçersiz.");
  mkdirSync(target, { recursive: true, mode: 0o700 });
  copyFileSync(
    database,
    join(target, DATABASE_FILENAME),
    constants.COPYFILE_EXCL,
  );
  mkdirSync(join(target, "uploads"), { mode: 0o700 });
  for (const image of images)
    copyFileSync(
      join(uploadDirectory, image.name),
      join(target, "uploads", image.name),
      constants.COPYFILE_EXCL,
    );
  return { directory: target, imageCount: images.length };
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  if (process.argv.length !== 4)
    throw Error(
      "Kullanım: node server/restore.mjs <yedek-dizini> <yeni-hedef-dizin>",
    );
  const result = restoreBackup(process.argv[2], process.argv[3]);
  console.log(
    `Yedek yeni dizine geri yüklendi: ${result.directory}. MFA anahtarını ayrı güvenli yedeğinden sağlayın.`,
  );
}
