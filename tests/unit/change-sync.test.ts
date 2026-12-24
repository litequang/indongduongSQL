import { test } from "node:test";
import assert from "node:assert/strict";
import {
  INITIAL_SYNC_KEYS,
  invalidationKeys,
  nextPollDelay,
} from "../../src/services/change-sync";

test("business changes refresh notifications immediately, and coalesce repeated keys", () => {
  const keys = invalidationKeys([
    "sales_orders",
    "production_orders",
    "fulfillment",
    "sales_orders",
    "notifications",
  ]);
  assert.deepEqual(
    new Set(keys.map((key) => key.join("/"))),
    new Set([
      "sales_orders",
      "designer_queue",
      "notifications",
      "production_orders",
      "reports",
      "fulfillment",
    ]),
  );
  assert.equal(keys.length, 6);
});
test("bootstrap refreshes current data; role and settings changes refresh related identity and access", () => {
  assert.deepEqual(invalidationKeys(["users", "settings"]), [
    ["users"],
    ["session"],
    ["settings"],
    ["access"],
  ]);
  for (const key of [
    "session",
    "access",
    "settings",
    "notifications",
    "customers",
    "production_orders",
    "sales_orders",
    "saved_designs",
    "fulfillment",
  ]) {
    assert(INITIAL_SYNC_KEYS.some((prefix) => prefix[0] === key));
  }
});
test("quiet polling backs off modestly, activity resets delay, and explicit setting is respected", () => {
  assert.equal(nextPollDelay(4000, 0), 4000);
  assert.equal(nextPollDelay(4000, 2), 4000);
  assert.equal(nextPollDelay(4000, 3), 8000);
  assert.equal(nextPollDelay(4000, 9), 8000);
  assert.equal(nextPollDelay(6000, 4), 10000);
  assert.equal(nextPollDelay(30000, 10), 30000);
  assert.equal(nextPollDelay(4000, 0, true), 10000);
});
