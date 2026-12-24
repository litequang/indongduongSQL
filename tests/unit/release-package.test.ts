import { test } from "node:test";
import assert from "node:assert/strict";
import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { strFromU8, unzipSync } from "fflate";
// The packager is deliberately standalone JavaScript for the release runner.
// @ts-expect-error package script is not a TypeScript module
import { packageHawkhost } from "../../scripts/package-hawkhost.mjs";

const sourceSha = "abcdef1234567890abcdef1234567890abcdef12";
const version = "20261224.121314";
const buildId = "20261224-121314-abcdef1-0123456789abcdef0123456789abcdef";

function fixture() {
  const root = mkdtempSync(path.join(tmpdir(), "idd-package-test-"));
  const put = (name: string, value: string) => {
    const file = path.join(root, name);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, value);
  };
  const info = {
    sourceSha,
    version,
    buildId,
    commit: sourceSha.slice(0, 7),
    timezone: "Asia/Ho_Chi_Minh",
    buildTime: "2026-12-24T12:13:14+07:00",
  };
  for (const file of [
    "app.cjs",
    "build/server.cjs",
    "build/migrate.mjs",
    "build/host-check.mjs",
    "package-lock.json",
    "THIRD_PARTY_NOTICES.md",
    "docs/CAI_HAWKHOST.md",
    "docs/OPERATIONS.md",
    "docs/RELEASE_WORKFLOW.md",
    "server/migrations/001_identity.sql",
    "dist/sw-update-guard.js",
  ])
    put(file, "synthetic fixture");
  put("package.json", JSON.stringify({ scripts: { dev: "not shipped" } }));
  put("dist/version.json", JSON.stringify(info));
  put("dist/index.html", buildId);
  put("dist/assets/index-KQhEAnIn.js", buildId);
  return { root, put, info };
}

test("versioned release archive binds source, manifest and each packaged file", (t) => {
  const { root } = fixture();
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const result = packageHawkhost(root, {
    currentSha: sourceSha,
    expectedSha: sourceSha,
  });
  assert.equal(
    result.filename,
    "indongduongSQL-hawkhost-v20261224.121314-abcdef.zip",
  );
  assert.equal(
    result.sha256,
    createHash("sha256").update(result.zip).digest("hex"),
  );
  const files = unzipSync(result.zip);
  const manifest = JSON.parse(strFromU8(files["release-manifest.json"]));
  const info = JSON.parse(strFromU8(files["dist/version.json"]));
  assert.equal(manifest.sourceSha, sourceSha);
  assert.equal(info.buildId, manifest.buildId);
  for (const [name, check] of Object.entries(manifest.files) as [
    string,
    { sha256: string; size: number },
  ][]) {
    assert.equal(files[name].length, check.size);
    assert.equal(
      createHash("sha256").update(files[name]).digest("hex"),
      check.sha256,
    );
  }
  assert.equal(files[".env"], undefined);
  assert.equal(
    JSON.parse(strFromU8(files["package.json"])).scripts.dev,
    undefined,
  );
});

test("stale builds and unexpected package paths fail closed", (t) => {
  const { root, put } = fixture();
  t.after(() => rmSync(root, { recursive: true, force: true }));
  assert.throws(
    () =>
      packageHawkhost(root, {
        expectedSha: sourceSha,
        currentSha: "0".repeat(40),
      }),
    /source does not match/,
  );
  const samePrefix = sourceSha.slice(0, 7) + "0".repeat(33);
  assert.throws(
    () =>
      packageHawkhost(root, {
        expectedSha: samePrefix,
        currentSha: samePrefix,
      }),
    /source does not match/,
  );
  put("dist/uploaded-data.txt", "not a generated asset");
  assert.throws(() => packageHawkhost(root), /Unexpected asset/);
});

test("an allowlisted path containing a symlink is excluded", (t) => {
  const { root, put } = fixture();
  t.after(() => rmSync(root, { recursive: true, force: true }));
  put("synthetic-private.txt", "test fixture");
  try {
    symlinkSync(
      path.join(root, "synthetic-private.txt"),
      path.join(root, "dist/icon.svg"),
    );
  } catch (error) {
    if (
      process.platform === "win32" &&
      (error as NodeJS.ErrnoException).code === "EPERM"
    ) {
      t.skip("Windows requires Developer Mode or symlink privilege");
      return;
    }
    throw error;
  }
  assert.throws(() => packageHawkhost(root), /Unexpected asset/);
});

test("source archives without Git can package locally but cannot be CI releases", (t) => {
  const { root, put, info } = fixture();
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const localBuildId = buildId.replace("abcdef1", "nogit");
  put(
    "dist/version.json",
    JSON.stringify({
      ...info,
      sourceSha: null,
      commit: null,
      buildId: localBuildId,
    }),
  );
  put("dist/index.html", localBuildId);
  put("dist/assets/index-KQhEAnIn.js", localBuildId);
  const local = packageHawkhost(root);
  assert.equal(local.manifest.sourceSha, null);
  assert.throws(
    () =>
      packageHawkhost(root, { expectedSha: sourceSha, currentSha: sourceSha }),
    /source does not match/,
  );
});
