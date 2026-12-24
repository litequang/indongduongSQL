import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { randomUUID, randomBytes } from "node:crypto";
import { prepareTestDatabase } from "../test-environment";
import { createApp } from "../../server/app";
import { Client } from "./http-client";
import {
  PRODUCTION_STATUSES,
  type ProductionOrder,
} from "../../shared/production";

test("batched production list matches detail and dashboard counts follow authenticated role visibility", async (t) => {
  const { pool, config } = await prepareTestDatabase();
  const app = await createApp(pool, config);
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert(address && typeof address !== "string");
  config.APP_ORIGIN = "http://127.0.0.1:" + address.port;
  t.after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await pool.end();
  });
  const dev = new Client(config.APP_ORIGIN);
  const password = randomBytes(24).toString("base64url");
  assert.equal(
    (
      await dev.request("/setup/bootstrap", "POST", {
        username: "batch_dev",
        name: "Test developer",
        password,
        setupSecret: config.SETUP_SECRET,
        companyName: "Test workshop",
      })
    ).status,
    201,
  );
  assert.equal(
    (
      await dev.request("/auth/login", "POST", {
        username: "batch_dev",
        password,
      })
    ).status,
    200,
  );
  async function staff(role: "PRINTER" | "DESIGNER", suffix: string) {
    const username = "batch_" + role.toLowerCase() + suffix;
    const r = await dev.request("/users", "POST", {
      username,
      name: username,
      role,
      password,
    });
    assert.equal(r.status, 201);
    const client = new Client(config.APP_ORIGIN);
    assert.equal(
      (await client.request("/auth/login", "POST", { username, password }))
        .status,
      200,
    );
    return { client, id: r.data.user.id as string };
  }
  const designer = await staff("DESIGNER", "1");
  const printer = await staff("PRINTER", "1");
  const other = await staff("PRINTER", "2");
  const unauthenticated = new Client(config.APP_ORIGIN);
  assert.equal(
    (await unauthenticated.request("/production-orders/summary")).status,
    401,
  );

  async function draft(owner: Client, assigned: string, name: string) {
    const r = await owner.request("/production-orders", "POST", {
      id: randomUUID(),
      title: name,
      printerId: assigned,
      instructionRaw: "200 tờ giấy BB58",
      totalSheets: 200,
      tags: ["B", "A"],
      items: [
        { id: randomUUID(), productName: name + " first", quantity: 100 },
        { id: randomUUID(), productName: name + " second", quantity: 100 },
      ],
      printImages: [
        { id: randomUUID(), label: name + " front", sheetCount: 100 },
        { id: randomUUID(), label: name + " back", sheetCount: 100 },
      ],
    });
    assert.equal(r.status, 201, JSON.stringify(r.data));
    return r.data.order as ProductionOrder;
  }
  async function dispatch(owner: Client, order: ProductionOrder) {
    const r = await owner.request(
      "/production-orders/" + order.id + "/dispatch",
      "POST",
      { version: order.version, requestId: randomUUID() },
    );
    assert.equal(r.status, 200, JSON.stringify(r.data));
    return r.data.order as ProductionOrder;
  }

  const mine = await draft(designer.client, printer.id, "Own draft");
  const theirs = await draft(dev, other.id, "Different draft");
  const first = await dispatch(
    designer.client,
    await draft(designer.client, printer.id, "First sent"),
  );
  const second = await dispatch(dev, await draft(dev, other.id, "Second sent"));
  assert.equal(
    (
      await other.client.request(
        "/production-orders/" + second.id + "/accept",
        "POST",
        { requestId: randomUUID(), version: second.version },
      )
    ).status,
    200,
  );

  for (const { client, visible } of [
    {
      client: designer.client,
      visible: [mine.id, first.id, second.id],
    },
    {
      client: dev,
      visible: [theirs.id, first.id, second.id],
    },
    { client: printer.client, visible: [first.id] },
    { client: other.client, visible: [second.id] },
  ]) {
    const page = await client.request("/production-orders?pageSize=20");
    assert.equal(page.status, 200);
    const listed = page.data.items as ProductionOrder[];
    assert.deepEqual(listed.map((o) => o.id).sort(), visible.sort());
    for (const order of listed) {
      const detail = await client.request("/production-orders/" + order.id);
      assert.equal(detail.status, 200);
      assert.deepEqual(order, detail.data.order);
      assert.deepEqual(order.tags, ["A", "B"]);
      assert.deepEqual(
        order.items.map((i) => i.productName),
        [order.title + " first", order.title + " second"],
      );
      assert.deepEqual(
        order.printImages.map((i) => i.label),
        [order.title + " front", order.title + " back"],
      );
    }
    const summary = await client.request("/production-orders/summary");
    assert.equal(summary.status, 200);
    for (const status of PRODUCTION_STATUSES) {
      const filter = await client.request(
        "/production-orders?pageSize=1&status=" + status,
      );
      assert.equal(filter.status, 200);
      assert.equal(summary.data.counts[status], filter.data.total, status);
      assert.equal(
        summary.data.counts[status],
        listed.filter((o) => o.status === status).length,
      );
    }
  }
});
