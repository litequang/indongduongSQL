import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { prepareTestDatabase } from "../test-environment";
import { createApp } from "../../server/app";
import { rows } from "../../server/database/pool";
import { Client } from "./http-client";

test("authenticated change checkpoint skips historical events and preserves subsequent committed updates", async (t) => {
  const { pool, config } = await prepareTestDatabase();
  const app = await createApp(pool, config);
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert(address && typeof address !== "string");
  config.APP_ORIGIN = "http://127.0.0.1:" + address.port;
  t.after(async () => {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
    await pool.end();
  });
  const guest = new Client(config.APP_ORIGIN);
  const developer = new Client(config.APP_ORIGIN);
  const password = randomBytes(24).toString("base64url");
  assert.equal((await guest.request("/changes?cursor=latest")).status, 401);
  assert.equal(
    (
      await guest.request("/setup/bootstrap", "POST", {
        username: "sync_developer",
        password,
        setupSecret: config.SETUP_SECRET,
        companyName: "Xưởng kiểm thử đồng bộ",
        name: "Kiểm thử đồng bộ",
      })
    ).status,
    201,
  );
  assert.equal(
    (
      await developer.request("/auth/login", "POST", {
        username: "sync_developer",
        password,
      })
    ).status,
    200,
  );
  const historical = await developer.request("/changes?cursor=0");
  assert.equal(historical.status, 200);
  assert(historical.data.changes.length > 0);
  const checkpoint = await developer.request("/changes?cursor=latest");
  const [state] = await rows(
    pool,
    "SELECT change_sequence FROM system_state WHERE id=1",
  );
  assert.equal(checkpoint.status, 200);
  assert.deepEqual(checkpoint.data, {
    changes: [],
    cursor: String(state.change_sequence),
    hasMore: false,
  });
  assert.equal(checkpoint.data.cursor, historical.data.cursor);
  const response = await developer.request("/users", "POST", {
    username: "sync_worker",
    password,
    name: "Nhân viên kiểm thử đồng bộ",
    role: "SALE",
  });
  assert.equal(response.status, 201);
  const delta = await developer.request(
    "/changes?cursor=" + checkpoint.data.cursor,
  );
  assert.equal(delta.status, 200);
  assert(
    delta.data.changes.some(
      (x: { entity: string; entityId: string }) =>
        x.entity === "users" && x.entityId === response.data.user.id,
    ),
  );
  assert(BigInt(delta.data.cursor) > BigInt(checkpoint.data.cursor));
  assert(
    delta.data.changes.every(
      (x: { sequence: string }) =>
        BigInt(x.sequence) > BigInt(checkpoint.data.cursor),
    ),
  );
  assert.deepEqual(
    (await developer.request("/changes?cursor=" + delta.data.cursor)).data,
    { changes: [], cursor: delta.data.cursor, hasMore: false },
  );
});
