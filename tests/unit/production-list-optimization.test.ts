import assert from "node:assert/strict";
import { test } from "node:test";
import type { Pool } from "mysql2/promise";
import type { User } from "../../shared/contracts";
import {
  listProduction,
  productionCounts,
  productionQuery,
} from "../../server/repositories/production";

const actor: User = {
  id: "owner",
  username: "owner",
  name: "Owner",
  role: "DESIGNER",
  phone: "",
  machineAssigned: "",
  avatarRegistryId: null,
  active: true,
  version: 1,
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
};

function makePool(select: (sql: string, values: unknown[]) => object[]) {
  const calls: { sql: string; values: unknown[] }[] = [];
  const execute = async (sql: string, values: unknown[]) => {
    calls.push({ sql, values });
    return [select(sql, values), []];
  };
  const connection = {
    execute,
    beginTransaction: async () => undefined,
    commit: async () => undefined,
    rollback: async () => undefined,
    release: () => undefined,
  };
  const pool = {
    execute,
    getConnection: async () => connection,
  } as unknown as Pool;
  return { pool, calls };
}

test("production page reads four child tables once, preserving DTO grouping and selected page order", async () => {
  const ids = Array.from({ length: 20 }, (_, i) => "order-" + i);
  const date = new Date("2026-01-01T00:00:00Z");
  const orderRows = ids.map((id) => ({
    id,
    created_at: date,
    updated_at: date,
  }));
  const childRows = [...ids].reverse().flatMap((id) => [
    { id: id + "-first", order_id: id },
    { id: id + "-second", order_id: id },
  ]);
  const { pool, calls } = makePool((sql, values) => {
    if (sql.startsWith("SELECT COUNT(*)")) return [{ n: "22" }];
    if (sql.startsWith("SELECT o.")) return orderRows;
    assert.deepEqual(values, ids);
    if (sql.includes("FROM production_allocations"))
      return ids.map((id) => ({
        id: id + "-allocation",
        production_item_id: id + "-first",
      }));
    if (sql.includes("FROM production_items")) return childRows;
    if (sql.includes("FROM production_print_images"))
      return ids.map((id) => ({ order_id: id, id: id + "-image" }));
    if (sql.includes("FROM production_tags"))
      return ids.map((id) => ({ order_id: id, tag: id + "-tag" }));
    throw Error("Unexpected SQL");
  });
  const response = await listProduction(
    pool,
    productionQuery.parse({ pageSize: 20 }),
    actor,
  );
  assert.equal(calls.length, 6);
  assert.equal(response.total, 22);
  assert.deepEqual(
    response.items.map((item) => item.id),
    ids,
  );
  for (const item of response.items) {
    assert.deepEqual(
      item.items.map((i) => i.id),
      [item.id + "-first", item.id + "-second"],
    );
    assert.deepEqual(
      item.items[0].allocations.map((a) => a.id),
      [item.id + "-allocation"],
    );
    assert.deepEqual(item.items[1].allocations, []);
    assert.deepEqual(
      item.printImages.map((i) => i.id),
      [item.id + "-image"],
    );
    assert.deepEqual(item.tags, [item.id + "-tag"]);
  }
  assert.match(calls[2].sql, /ORDER BY order_id,position,id$/);
  assert.match(calls[3].sql, /ORDER BY a.id$/);
  assert.match(calls[4].sql, /ORDER BY order_id,position,id$/);
  assert.match(calls[5].sql, /ORDER BY order_id,tag$/);
});

test("empty production page skips every child query", async () => {
  const { pool, calls } = makePool((sql) =>
    sql.startsWith("SELECT COUNT(*)") ? [{ n: 0 }] : [],
  );
  const response = await listProduction(pool, productionQuery.parse({}), actor);
  assert.deepEqual(response.items, []);
  assert.equal(calls.length, 2);
});

test("dashboard uses one count query with the production visibility predicates and zero fills missing stages", async () => {
  const { pool, calls } = makePool(() => [
    { status: "WAITING_PRINT", n: "3" },
    { status: "PRINTED", n: "1" },
  ]);
  const printer: User = { ...actor, id: "printer", role: "PRINTER" };
  const { counts } = await productionCounts(pool, printer);
  assert.equal(calls.length, 1);
  assert.match(calls[0].sql, /\(o.status<>'DRAFT' OR o.created_by=\?\)/);
  assert.match(calls[0].sql, /o.status<>'DRAFT' AND o.printer_id=\?/);
  assert.match(calls[0].sql, /GROUP BY o.status$/);
  assert.deepEqual(calls[0].values, ["printer", "printer"]);
  assert.deepEqual(counts, {
    DRAFT: 0,
    WAITING_ACCEPTANCE: 0,
    ACCEPTED: 0,
    WAITING_PRINT: 3,
    PRINTING: 0,
    PRINTED: 1,
    CANCELLED: 0,
  });
  await productionCounts(pool, actor);
  assert.deepEqual(calls[1].values, ["owner"]);
  assert.doesNotMatch(calls[1].sql, /o.printer_id=\?/);
});
