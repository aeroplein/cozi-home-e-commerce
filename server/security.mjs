import {
  argon2 as argon2Callback,
  scrypt as scryptCallback,
  randomBytes,
  timingSafeEqual,
  createCipheriv,
  createDecipheriv,
  createHmac,
} from "node:crypto";
import { promisify } from "node:util";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ApiError } from "./validation.mjs";

const argon2 = promisify(argon2Callback),
  scrypt = promisify(scryptCallback);
const parameters = { memory: 19456, passes: 2, parallelism: 1, tagLength: 32 };
export async function passwordHash(password) {
  const salt = randomBytes(16);
  const digest = await argon2("argon2id", {
    ...parameters,
    message: password,
    nonce: salt,
  });
  return `argon2id:v1:${salt.toString("hex")}:${digest.toString("hex")}`;
}
export async function passwordMatches(password, saved) {
  if (saved.startsWith("argon2id:v1:")) {
    const [, , salt, digest] = saved.split(":");
    if (!/^[a-f0-9]{32}$/.test(salt) || !/^[a-f0-9]{64}$/.test(digest))
      return false;
    const candidate = await argon2("argon2id", {
      ...parameters,
      message: password,
      nonce: Buffer.from(salt, "hex"),
    });
    return timingSafeEqual(candidate, Buffer.from(digest, "hex"));
  }
  // Legacy hashes are upgraded only after successful password verification.
  const [salt, digest] = saved.split(":");
  if (!/^[a-f0-9]{32}$/.test(salt) || !/^[a-f0-9]{128}$/.test(digest))
    return false;
  return timingSafeEqual(
    await scrypt(password, salt, 64),
    Buffer.from(digest, "hex"),
  );
}
export function encryptionKey(directory, configured, production) {
  if (configured) {
    if (!/^[A-Za-z0-9+/]{43}=$/.test(configured))
      throw Error("MFA_ENCRYPTION_KEY must be a base64-encoded 32-byte key.");
    return Buffer.from(configured, "base64");
  }
  if (production)
    throw Error("Production requires MFA_ENCRYPTION_KEY from a secret store.");
  const path = join(directory, "mfa-encryption-key.txt");
  if (!existsSync(path))
    writeFileSync(path, randomBytes(32).toString("base64"), {
      flag: "wx",
      mode: 0o600,
    });
  const key = Buffer.from(readFileSync(path, "utf8").trim(), "base64");
  if (key.length !== 32) throw Error("Invalid local MFA encryption key.");
  return key;
}
export function seal(secret, key, adminId) {
  const iv = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from(adminId));
  const ciphertext = Buffer.concat([
    cipher.update(secret, "utf8"),
    cipher.final(),
  ]);
  return [iv, cipher.getAuthTag(), ciphertext]
    .map((b) => b.toString("base64url"))
    .join(".");
}
export function unseal(value, key, adminId) {
  const [iv, tag, ciphertext] = value
    .split(".")
    .map((v) => Buffer.from(v, "base64url"));
  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAAD(Buffer.from(adminId));
  decipher.setAuthTag(tag);
  return Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]).toString("utf8");
}
const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export function newTotpSecret() {
  let bits = "";
  for (const byte of randomBytes(20)) bits += byte.toString(2).padStart(8, "0");
  return bits
    .match(/.{5}/g)
    .map((v) => alphabet[parseInt(v, 2)])
    .join("");
}
export function totpCode(
  secret,
  step = Math.floor(Date.now() / 30000),
  digits = 6,
) {
  const bits = [...secret]
    .map((c) => alphabet.indexOf(c).toString(2).padStart(5, "0"))
    .join("");
  const key = Buffer.from(bits.match(/.{8}/g).map((v) => parseInt(v, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const digest = createHmac("sha1", key).update(counter).digest(),
    offset = digest.at(-1) & 15;
  return String(
    (digest.readUInt32BE(offset) & 0x7fffffff) % 10 ** digits,
  ).padStart(digits, "0");
}
export function verifyTotp(secret, code, lastStep = -1) {
  if (typeof code !== "string" || !/^\d{6}$/.test(code)) return null;
  const step = Math.floor(Date.now() / 30000);
  for (const candidate of [step, step - 1, step + 1]) {
    if (
      candidate > lastStep &&
      timingSafeEqual(
        Buffer.from(code),
        Buffer.from(totpCode(secret, candidate)),
      )
    )
      return candidate;
  }
  return null;
}
export function readCookie(req, name) {
  const value = req.headers.cookie
    ?.split(";")
    .map((v) => v.trim())
    .find((v) => v.startsWith(name + "="))
    ?.slice(name.length + 1);
  return value && /^[A-Za-z0-9_-]{43}$/.test(value) ? value : null;
}
export const permissions = {
  owner: ["catalog", "orders", "fulfillment", "cancel", "audit"],
  catalog: ["catalog"],
  fulfillment: ["orders", "fulfillment"],
  viewer: [],
};
export function requirePermission(admin, permission) {
  if (!permissions[admin.role]?.includes(permission))
    throw new ApiError(403, "FORBIDDEN", "Bu işlem için yetkiniz yok.");
}
export function securityHeaders({ production, publicOrigin }) {
  if (production) {
    let origin;
    try {
      origin = new URL(publicOrigin);
    } catch {
      throw Error("Production requires a valid HTTPS PUBLIC_ORIGIN.");
    }
    if (
      origin.protocol !== "https:" ||
      origin.origin !== publicOrigin ||
      origin.username ||
      origin.password
    )
      throw Error(
        "PUBLIC_ORIGIN must be an HTTPS origin without credentials, path or trailing slash.",
      );
  }
  return (req, res, next) => {
    res.set({
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "X-Frame-Options": "DENY",
      "Permissions-Policy":
        "camera=(), microphone=(), geolocation=(), payment=()",
      "X-Robots-Tag": "noindex, nofollow",
      "Content-Security-Policy": [
        "default-src 'self'",
        `script-src 'self'${production ? "" : " 'unsafe-inline'"}`,
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' https: data:",
        "font-src 'self'",
        `connect-src 'self'${production ? "" : " ws://127.0.0.1:* ws://localhost:*"}`,
        "object-src 'none'",
        "base-uri 'none'",
        "frame-ancestors 'none'",
        "form-action 'self'",
        ...(production ? ["upgrade-insecure-requests"] : []),
      ].join("; "),
    });
    if (production && !req.secure) {
      if (["GET", "HEAD"].includes(req.method))
        return res.redirect(308, publicOrigin + req.originalUrl);
      return res
        .status(400)
        .json({
          code: "HTTPS_REQUIRED",
          message: "İşlem için HTTPS bağlantısı gerekli.",
        });
    }
    if (production) res.set("Strict-Transport-Security", "max-age=31536000");
    next();
  };
}
