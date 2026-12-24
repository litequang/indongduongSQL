import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { createBuildInfo } from "../../scripts/build-info";
import { differentBuild, parseBuild } from "../../src/pwa/update";

test("deployed build metadata rejects invalid and DEV responses, compares full ID", () => {
  const now = new Date("2026-12-24T03:00:00.000Z");
  const current = createBuildInfo(".", now, () => "abc1234");
  const next = createBuildInfo(".", now, () => "abc1234");
  assert.equal(next.version, current.version);
  assert.equal(differentBuild(current, next), true);
  assert.equal(differentBuild(current, parseBuild(current)), false);
  assert.equal(differentBuild(null, next), false);
  assert.equal(differentBuild(current, null), false);
  assert.equal(parseBuild({ ...current, version: "DEV" }), null);
  assert.equal(
    parseBuild({
      ...current,
      buildId: next.buildId.replace("100000", "999999"),
    }),
    null,
  );
  assert.equal(
    parseBuild({ ...current, buildTime: "2026-12-24T11:00:00+07:00" }),
    null,
  );
  assert.equal(parseBuild("<html>500</html>"), null);
  assert.deepEqual(parseBuild({ ...current, sourceSha: "a".repeat(40) }), {
    ...current,
    sourceSha: "a".repeat(40),
  });
});

test("waiting worker activates only for the confirmed single app window", async () => {
  const script = await readFile(
    new URL("../../public/sw-update-guard.js", import.meta.url),
    "utf8",
  );
  let handler!: (event: {
    data: { type: string };
    source: { id: string };
    ports: { postMessage: (message: unknown) => void; close: () => void }[];
    waitUntil: (promise: Promise<void>) => void;
    stopImmediatePropagation: () => void;
  }) => void;
  const windowClients = [{ id: "source", url: "https://app.test/" }];
  let activations = 0;
  runInNewContext(script, {
    URL,
    self: {
      registration: { scope: "https://app.test/" },
      clients: {
        matchAll: async (options: unknown) => {
          assert.equal(
            (options as { includeUncontrolled: boolean }).includeUncontrolled,
            true,
          );
          return windowClients;
        },
      },
      skipWaiting: async () => {
        activations++;
      },
      addEventListener: (_name: string, listener: typeof handler) => {
        handler = listener;
      },
    },
  });
  async function message(type: string, source = "source") {
    let pending: Promise<void> | undefined;
    let reply: unknown;
    let blocked = false;
    handler({
      data: { type },
      source: { id: source },
      ports: [
        {
          postMessage: (m) => {
            reply = m;
          },
          close: () => undefined,
        },
      ],
      waitUntil: (p) => {
        pending = p;
      },
      stopImmediatePropagation: () => {
        blocked = true;
      },
    });
    await pending;
    return { reply: JSON.parse(JSON.stringify(reply ?? null)), blocked };
  }
  assert.equal((await message("SKIP_WAITING")).blocked, true);
  assert.equal((await message("UNRELATED")).reply, null);
  assert.deepEqual((await message("IDD_APPLY_UPDATE", "missing")).reply, {
    ok: false,
    reason: "source",
  });
  windowClients.push({ id: "other", url: "https://app.test/#production/new" });
  assert.deepEqual((await message("IDD_APPLY_UPDATE")).reply, {
    ok: false,
    reason: "other-tabs",
  });
  assert.equal(activations, 0);
  windowClients.pop();
  assert.deepEqual((await message("IDD_APPLY_UPDATE")).reply, { ok: true });
  assert.equal(activations, 1);
});
