import assert from "node:assert/strict";
import { test } from "node:test";
import { createBuildInfo } from "../../scripts/build-info";

test("build version uses Vietnam date and time, with a distinct ID per build", () => {
  const now = new Date("2026-12-23T17:00:01.000Z");
  const a = createBuildInfo(".", now, () => "abc1234");
  const b = createBuildInfo(".", now, () => "abc1234");
  assert.equal(a.version, "20261224.000001");
  assert.equal(a.buildTime, "2026-12-24T00:00:01+07:00");
  assert.equal(a.timezone, "Asia/Ho_Chi_Minh");
  assert.equal(a.commit, "abc1234");
  assert.match(a.buildId, /^20261224-000001-abc1234-[a-f0-9]{32}$/);
  assert.notEqual(a.buildId, b.buildId);
});

test("source archives without Git still receive a version", () => {
  const a = createBuildInfo(".", new Date("2026-12-24T03:00:00Z"), () => {
    throw new Error("no git");
  });
  assert.equal(a.commit, null);
  assert.match(a.buildId, /^20261224-100000-nogit-[a-f0-9]{32}$/);
});
