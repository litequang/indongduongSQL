import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { randomUUID, randomBytes } from "node:crypto";
import sharp from "sharp";
import { prepareTestDatabase } from "../test-environment";
import { createApp } from "../../server/app";
import type { ObjectStore } from "../../server/storage/objects";
import { Client } from "./http-client";

test("operational metrics are Developer only, no-store, and report real image registry/verification aggregates", async (t) => {
  const { config, pool } = await prepareTestDatabase();
  const primary = new Map<string, Buffer>();
  const backup = new Map<string, Buffer>();
  const store: ObjectStore = {
    provider: "host",
    backupEnabled: true,
    get: async (key, isBackup) =>
      (isBackup ? backup : primary).get(key) ?? null,
    put: async (key, bytes, _mime, isBackup) => {
      (isBackup ? backup : primary).set(key, bytes);
    },
    delete: async (key, isBackup) => {
      (isBackup ? backup : primary).delete(key);
    },
  };
  const server = (await createApp(pool, config, store)).listen(0, "127.0.0.1");
  await once(server, "listening");
  const addr = server.address();
  assert(addr && typeof addr !== "string");
  config.APP_ORIGIN = "http://127.0.0.1:" + addr.port;
  t.after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await pool.end();
  });
  const dev = new Client(config.APP_ORIGIN);
  const other = new Client(config.APP_ORIGIN);
  const password = randomBytes(24).toString("base64url");
  async function must(
    client: Client,
    url: string,
    status: number,
    method = "GET",
    body?: unknown,
  ) {
    const r = await client.request(url, method, body);
    assert.equal(r.status, status, JSON.stringify(r.data));
    return r;
  }
  await must(dev, "/setup/bootstrap", 201, "POST", {
    username: "ops_dev",
    name: "Ops test",
    password,
    setupSecret: config.SETUP_SECRET,
    companyName: "Synthetic workshop",
  });
  await must(dev, "/auth/login", 200, "POST", {
    username: "ops_dev",
    password,
  });
  await must(dev, "/users", 201, "POST", {
    username: "ops_other",
    name: "Other",
    role: "MANAGER",
    password,
  });
  await must(other, "/auth/login", 200, "POST", {
    username: "ops_other",
    password,
  });
  await must(other, "/operations/metrics", 403);
  await must(new Client(dev.base), "/operations/metrics", 401);
  const empty = await must(dev, "/operations/metrics", 200);
  assert.match(empty.headers.get("cache-control") || "", /no-store/);
  assert.equal(empty.data.lastImageVerify, null);
  assert.equal(empty.data.storage.activeCount, 0);
  const id = randomUUID();
  const target = randomUUID();
  await must(dev, "/images", 201, "POST", {
    id,
    targetId: target,
    targetType: "DESIGN",
  });
  await must(dev, "/images", 201, "POST", {
    id: randomUUID(),
    targetId: target,
    targetType: "DESIGN",
  });
  const png = await sharp({
    create: { width: 20, height: 15, channels: 3, background: "#123456" },
  })
    .png()
    .toBuffer();
  const result = await fetch(dev.base + "/api/images/" + id + "/content", {
    method: "PUT",
    headers: {
      Cookie: dev.cookie,
      Origin: dev.base,
      "X-CSRF-Token": dev.csrf,
      "Content-Type": "image/png",
    },
    body: new Uint8Array(png),
  });
  assert.equal(result.status, 200, await result.text());
  for (const mode of ["BACKUP", "VERIFY"]) {
    const job = randomUUID();
    await must(dev, "/storage/jobs", 201, "POST", { id: job, mode });
    const data = await must(
      dev,
      "/storage/jobs/" + job + "/run",
      200,
      "POST",
      {},
    );
    assert.equal(data.data.ok, true);
  }
  const { data: snapshot } = await must(dev, "/operations/metrics", 200);
  const actualSize = primary.get("local/" + id)!.length;
  assert.deepEqual(snapshot.storage, {
    activeCount: 1,
    activeBytes: actualSize,
    localCount: 1,
    localBytes: actualSize,
    stagedCount: 1,
    stagedBytes: 0,
    deletedCount: 0,
  });
  assert.equal(snapshot.lastImageVerify.total, 1);
  assert.equal(snapshot.lastImageVerify.ok, 1);
  assert.equal(snapshot.lastImageVerify.failed, 0);
  assert.equal(snapshot.lastImageVerify.pending, 0);
  assert.equal(snapshot.database.connectionLimit, config.DB_POOL_LIMIT);
  assert.equal(snapshot.database.queueLimit, config.DB_POOL_QUEUE_LIMIT);
  assert(snapshot.api.completed > 0);
  assert(snapshot.api.meanMs >= 0);
  assert(snapshot.process.residentBytes > 0);
  // The public payload contains aggregate fields only, never records or paths.
  assert(!JSON.stringify(snapshot).includes(id));
  assert(!JSON.stringify(snapshot).includes(config.DB_NAME));
});
