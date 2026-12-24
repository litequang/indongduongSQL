import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import sharp from "sharp";
import { digest } from "../../server/storage/objects";
import {
  createThumbnailCache,
  makeThumbnail,
  THUMBNAIL_POLICY,
} from "../../server/storage/thumbnails";

test("WebP preview respects source aspect ratio, size cap, and no enlargement", async () => {
  const raw = randomBytes(1200 * 800 * 3);
  const source = await sharp(raw, {
    raw: { width: 1200, height: 800, channels: 3 },
  })
    .png()
    .toBuffer();
  const previous = digest(source);
  const thumbnail = await makeThumbnail(source);
  const metadata = await sharp(thumbnail).metadata();
  assert.equal(metadata.format, "webp");
  assert.ok(metadata.width && metadata.width <= THUMBNAIL_POLICY.maxDimension);
  assert.ok(
    metadata.height && metadata.height <= THUMBNAIL_POLICY.maxDimension,
  );
  assert.ok(Math.abs(metadata.width / metadata.height - 1.5) < 0.02);
  assert.ok(thumbnail.length <= THUMBNAIL_POLICY.maxBytes);
  assert.equal(digest(source), previous);

  const small = await sharp({
    create: { width: 30, height: 20, channels: 4, background: "transparent" },
  })
    .png()
    .toBuffer();
  const info = await sharp(await makeThumbnail(small)).metadata();
  assert.equal(info.width, 30);
  assert.equal(info.height, 20);
  assert.equal(info.hasAlpha, true);
});

test("concurrent preview requests share one verified read; failures are not cached", async () => {
  const bytes = await sharp({
    create: { width: 80, height: 60, channels: 3, background: "#2468ac" },
  })
    .png()
    .toBuffer();
  const cache = createThumbnailCache();
  const hash = digest(bytes);
  let reads = 0;
  const read = async () => {
    reads++;
    return bytes;
  };
  const results = await Promise.all(
    Array.from({ length: 8 }, () => cache.get("image", hash, read)),
  );
  assert.equal(reads, 1);
  assert.ok(results.every((r) => r.equals(results[0])));
  assert.ok((await cache.get("image", hash, read)).equals(results[0]));
  assert.equal(reads, 1);
  await assert.rejects(() => cache.get("unavailable", hash, async () => null));
  await assert.rejects(() =>
    cache.get("unavailable", hash, async () => Buffer.from("incorrect")),
  );
  await cache.get("unavailable", hash, read);
  assert.equal(reads, 2);
});

test("preview work is limited to two original reads at a time", async () => {
  const source = await sharp({
    create: { width: 15, height: 10, channels: 3, background: "red" },
  })
    .png()
    .toBuffer();
  const cache = createThumbnailCache();
  let active = 0;
  let peak = 0;
  const read = async () => {
    peak = Math.max(peak, ++active);
    await new Promise((resolve) => setTimeout(resolve, 15));
    active--;
    return source;
  };
  await Promise.all(
    Array.from({ length: 6 }, (_, i) =>
      cache.get("image-" + i, digest(source), read),
    ),
  );
  assert.equal(peak, THUMBNAIL_POLICY.maxConcurrent);
});
