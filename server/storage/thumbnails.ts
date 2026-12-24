import sharp from "sharp";
import { ApiError } from "../errors";
import { digest } from "./objects";

export const THUMBNAIL_POLICY = {
  maxDimension: 512,
  maxBytes: 100 * 1024,
  cacheBytes: 6 * 1024 * 1024,
  cacheEntries: 96,
  cacheTtlMs: 3 * 60 * 1000,
  maxConcurrent: 2,
  maxPending: 32,
} as const;

/** Create a bounded preview from the immutable, checksum-verified image. */
export async function makeThumbnail(source: Buffer): Promise<Buffer> {
  for (const [width, quality] of [
    [THUMBNAIL_POLICY.maxDimension, 76],
    [384, 64],
    [256, 56],
    [192, 48],
  ]) {
    const result = await sharp(source, { limitInputPixels: 16_000_000 })
      .resize({ width, height: width, fit: "inside", withoutEnlargement: true })
      .webp({ quality, effort: 3 })
      .toBuffer();
    if (result.length <= THUMBNAIL_POLICY.maxBytes) return result;
  }
  throw new ApiError(
    503,
    "THUMBNAIL_UNAVAILABLE",
    "Chưa tạo được ảnh xem trước.",
  );
}

/**
 * Small per-process LRU for derived bytes only. No disk, R2 writes, or
 * authorization decisions are cached. The caller must authorize every read
 * and revalidate the current registry entry immediately before sending bytes.
 * Full originals are not retained here and failed jobs are never cached.
 */
export function createThumbnailCache() {
  const entries = new Map<string, { bytes: Buffer; expires: number }>();
  const pending = new Map<string, Promise<Buffer>>();
  const queue: (() => void)[] = [];
  let active = 0;
  let size = 0;

  function forget(key: string) {
    const entry = entries.get(key);
    if (!entry) return;
    size -= entry.bytes.length;
    entries.delete(key);
  }

  function runNext() {
    while (active < THUMBNAIL_POLICY.maxConcurrent && queue.length) {
      active++;
      queue.shift()!();
    }
  }

  return {
    async get(
      key: string,
      expectedHash: string,
      readOriginal: () => Promise<Buffer | null>,
    ): Promise<Buffer> {
      const cacheKey = key + ":" + expectedHash;
      const entry = entries.get(cacheKey);
      if (entry && entry.expires > Date.now()) {
        entries.delete(cacheKey);
        entries.set(cacheKey, entry);
        return entry.bytes;
      }
      forget(cacheKey);
      const existing = pending.get(cacheKey);
      if (existing) return existing;
      if (pending.size >= THUMBNAIL_POLICY.maxPending)
        throw new ApiError(
          503,
          "THUMBNAIL_BUSY",
          "Máy chủ đang tạo ảnh xem trước. Thử lại sau.",
        );

      // Queue callbacks, not decoded images: a large library cannot create
      // unbounded Sharp work or retain all the original image buffers in RAM.
      const job = new Promise<Buffer>((resolve, reject) => {
        queue.push(() => {
          void (async () => {
            const original = await readOriginal();
            if (!original || digest(original) !== expectedHash)
              throw new ApiError(
                503,
                "IMAGE_INTEGRITY",
                "Ảnh thiếu hoặc sai checksum. Liên hệ kỹ thuật để khôi phục.",
              );
            const bytes = await makeThumbnail(original);
            entries.set(cacheKey, {
              bytes,
              expires: Date.now() + THUMBNAIL_POLICY.cacheTtlMs,
            });
            size += bytes.length;
            while (
              size > THUMBNAIL_POLICY.cacheBytes ||
              entries.size > THUMBNAIL_POLICY.cacheEntries
            ) {
              forget(entries.keys().next().value!);
            }
            return bytes;
          })()
            .then(resolve, reject)
            .finally(() => {
              active--;
              runNext();
            });
        });
      });
      pending.set(cacheKey, job);
      runNext();
      try {
        return await job;
      } finally {
        pending.delete(cacheKey);
      }
    },
  };
}
