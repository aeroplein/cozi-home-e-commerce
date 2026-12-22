import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";

const imageTypes = {
  png: "image/png",
  jpg: "image/jpeg",
  webp: "image/webp",
};

export function imageMime(filename) {
  const match = /^[a-f0-9-]{1,80}\.(png|jpg|webp)$/.exec(filename);
  return match ? imageTypes[match[1]] : null;
}

export function imageContentMime(bytes) {
  if (!Buffer.isBuffer(bytes) || bytes.length < 12) return null;
  if (
    bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  )
    return imageTypes.png;
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255)
    return imageTypes.jpg;
  if (
    bytes.toString("ascii", 0, 4) === "RIFF" &&
    bytes.toString("ascii", 8, 12) === "WEBP"
  )
    return imageTypes.webp;
  return null;
}

function checkedName(filename) {
  if (!imageMime(filename)) throw Error("Invalid catalog image filename.");
  return filename;
}

export function localImages(directory) {
  const file = (name) => join(directory, checkedName(name));
  return {
    async get(name) {
      try {
        return await readFile(file(name));
      } catch (error) {
        if (error.code === "ENOENT") return null;
        throw error;
      }
    },
    async put(name, bytes) {
      const path = file(name);
      await mkdir(directory, { recursive: true });
      await writeFile(path, bytes, { flag: "wx" });
    },
    async remove(name) {
      try {
        await unlink(file(name));
      } catch (error) {
        if (error.code !== "ENOENT") throw error;
      }
    },
  };
}

export function supabaseImages({ url, key, bucket, request = fetch }) {
  const origin = new URL(url);
  if (
    origin.protocol !== "https:" ||
    origin.username ||
    origin.password ||
    origin.pathname !== "/" ||
    origin.search ||
    origin.hash ||
    !key ||
    !/^[a-z0-9][a-z0-9-]{0,62}$/.test(bucket ?? "")
  )
    throw Error("Invalid Supabase Storage configuration.");

  async function call(path, options = {}) {
    try {
      return await request(new URL("/storage/v1/object/" + path, origin), {
        ...options,
        headers: {
          apikey: key,
          Authorization: "Bearer " + key,
          ...options.headers,
        },
        redirect: "error",
        signal: AbortSignal.timeout(8000),
      });
    } catch {
      throw Error("Catalog image storage is unavailable.");
    }
  }

  return {
    async get(name) {
      const response = await call(
        "authenticated/" + bucket + "/" + checkedName(name),
      );
      if (response.status === 404) return null;
      if (response.status === 400) {
        const error = await response.json().catch(() => null);
        if (String(error?.statusCode) === "404" && error?.error === "not_found" && error?.message === "Object not found") return null;
      }
      if (!response.ok) throw Error("Catalog image read failed.");
      if (Number(response.headers.get("content-length")) > 5 * 1024 * 1024)
        throw Error("Catalog image exceeds size limit.");
      const bytes = Buffer.from(await response.arrayBuffer());
      if (
        bytes.length > 5 * 1024 * 1024 ||
        imageContentMime(bytes) !== imageMime(name)
      )
        throw Error("Invalid catalog image.");
      return bytes;
    },
    async put(name, bytes) {
      checkedName(name);
      if (
        bytes.length > 5 * 1024 * 1024 ||
        imageContentMime(bytes) !== imageMime(name)
      )
        throw Error("Invalid catalog image.");
      const response = await call(bucket + "/" + name, {
        method: "POST",
        headers: { "content-type": imageMime(name), "x-upsert": "false" },
        body: bytes,
      });
      if (!response.ok) throw Error("Catalog image upload failed.");
      await response.body?.cancel();
    },
    async remove(name) {
      const response = await call(bucket, {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ prefixes: [checkedName(name)] }),
      });
      if (!response.ok) throw Error("Catalog image cleanup failed.");
      await response.body?.cancel();
    },
  };
}
