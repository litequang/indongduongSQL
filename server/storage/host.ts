import path from "node:path";
import { randomUUID } from "node:crypto";
import { constants } from "node:fs";
import { mkdir, realpath, lstat, open, link, unlink } from "node:fs/promises";
import { ApiError } from "../errors";
import { digest, type ObjectStore } from "./objects";
import { IMAGE_POLICY } from "./config";

export function imageDirectory(database: string) {
  return (
    process.env.IMAGE_STORAGE_DIR ||
    path.resolve("..", ".idd-images-" + database)
  );
}
const unavailable = () =>
  new ApiError(
    503,
    "PRIVATE_DIRECTORY",
    "Kiểm tra thư mục ảnh riêng, quyền ghi và dung lượng hosting.",
  );
const remoteMissing = () =>
  new ApiError(503, "R2_REQUIRED", "Ảnh thuộc kho R2. Kiểm tra cấu hình R2.");
const code = (e: unknown) => (e as NodeJS.ErrnoException)?.code;

async function directory(root: string) {
  if (!path.isAbsolute(root)) throw unavailable();
  const resolved = path.resolve(root);
  if (
    resolved === path.parse(resolved).root ||
    resolved === process.cwd() ||
    /(^|[\\/])(public_html|www|dist|public|htdocs|httpdocs|node_modules|build)([\\/]|$)/i.test(
      resolved,
    )
  )
    throw unavailable();
  await mkdir(resolved, { recursive: true, mode: 0o700 });
  const stat = await lstat(resolved);
  if (
    !stat.isDirectory() ||
    (await realpath(resolved)) !== resolved ||
    (process.getuid &&
      (stat.uid !== process.getuid() || (stat.mode & 0o077) !== 0))
  )
    throw unavailable();
  return resolved;
}

export function hostStore(
  root: string,
  remote: ObjectStore | null,
): ObjectStore {
  async function file(key: string) {
    if (!/^local\/[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(key))
      throw unavailable();
    return path.join(await directory(root), key.slice(6));
  }
  function cloud() {
    if (!remote) throw remoteMissing();
    return remote;
  }
  async function localGet(key: string) {
    try {
      const handle = await open(
        await file(key),
        constants.O_RDONLY |
          (constants.O_NOFOLLOW ?? 0) |
          (constants.O_NONBLOCK ?? 0),
      );
      try {
        const stat = await handle.stat();
        if (!stat.isFile() || stat.size > IMAGE_POLICY.maxBytes)
          throw unavailable();
        return await handle.readFile();
      } finally {
        await handle.close();
      }
    } catch (e) {
      if (code(e) === "ENOENT") return null;
      throw unavailable();
    }
  }
  return {
    provider: remote ? "r2" : "host",
    backupEnabled: !!remote?.backupEnabled,
    async get(key, backup = false) {
      if (!backup && key.startsWith("local/")) return localGet(key);
      return cloud().get(key, backup);
    },
    async put(key, bytes, mime, backup = false) {
      if (backup || !key.startsWith("local/"))
        return cloud().put(key, bytes, mime, backup);
      if (bytes.length > IMAGE_POLICY.maxBytes || !bytes.length)
        throw unavailable();
      try {
        const dest = await file(key);
        const tmp = dest + "." + randomUUID() + ".tmp";
        const h = await open(tmp, "wx", 0o600);
        try {
          try {
            await h.writeFile(bytes);
            await h.sync();
          } finally {
            await h.close();
          }
          // Publish the complete file atomically without replacing a concurrent upload.
          try {
            await link(tmp, dest);
          } catch (e) {
            if (code(e) !== "EEXIST") throw e;
            const prior = await localGet(key);
            if (!prior || digest(prior) !== digest(bytes))
              throw new ApiError(
                409,
                "OBJECT_CONFLICT",
                "Ảnh đã tồn tại với nội dung khác.",
              );
          }
        } finally {
          await unlink(tmp);
        }
      } catch (e) {
        if (e instanceof ApiError) throw e;
        throw unavailable();
      }
    },
    async delete(key, backup = false) {
      if (backup || !key.startsWith("local/")) {
        await cloud().delete(key, backup);
        if (backup || !key.startsWith("migrated/")) return;
        key = "local/" + key.slice(9);
      }
      try {
        await unlink(await file(key));
      } catch (e) {
        if (code(e) !== "ENOENT") throw unavailable();
      }
    },
  };
}

export async function probeHost(root: string) {
  const store = hostStore(root, null);
  const key = "local/" + randomUUID();
  const data = Buffer.from(randomUUID());
  await store.put(key, data, "application/octet-stream");
  try {
    if (!(await store.get(key))?.equals(data)) throw unavailable();
  } finally {
    await store.delete(key);
  }
}
