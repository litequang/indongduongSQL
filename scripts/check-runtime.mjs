import { readFile, readdir, access } from "node:fs/promises";
import assert from "node:assert/strict";
assert(
  !(await access("legacy/firebase").then(
    () => true,
    () => false,
  )),
  "Retired Firebase reference must stay out of the current tree.",
);
const lock = JSON.parse(await readFile("package-lock.json", "utf8"));
assert(
  !Object.keys(lock.packages).some((p) =>
    /(?:^|node_modules\/)(?:@firebase\/|firebase(?:-admin|-functions)?(?:\/|$))/.test(
      p,
    ),
  ),
  "Firebase dependency in lockfile.",
);
async function checkSources(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = `${directory}/${entry.name}`;
    if (entry.isDirectory()) await checkSources(file);
    else if (/\.[cm]?[jt]sx?$/.test(file))
      assert(
        !/(?:from\s*|import\s*\(|require\s*\()\s*["'][^"']*(?:firebase|legacy\/)|workshop_data\.json/.test(
          await readFile(file, "utf8"),
        ),
        `Non-SQL source import: ${file}`,
      );
  }
}
for (const root of ["src", "server", "shared"]) await checkSources(root);
const files = (await readdir("dist/assets"))
  .filter((name) => name.endsWith(".js"))
  .map((name) => `dist/assets/${name}`);
files.push("build/server.cjs");
assert(
  !(await readdir("dist")).some(
    (name) => name.endsWith(".cjs") || name.endsWith(".map"),
  ),
  "Backend artifacts must never be placed in the public static root.",
);
for (const file of files) {
  const source = await readFile(file, "utf8");
  assert(
    !/firebaseapp\.com|firebasestorage\.app|firestore\.googleapis|workshop_data\.json|getFirebaseDb|GoogleGenAI/.test(
      source,
    ),
    `Legacy runtime found: ${file}`,
  );
}
const packageJson = JSON.parse(await readFile("package.json", "utf8"));
assert(!packageJson.dependencies.firebase);
assert(!packageJson.dependencies["firebase-admin"]);
const info = JSON.parse(await readFile("dist/version.json", "utf8"));
assert.match(info.version, /^\d{8}\.\d{6}$/);
assert.match(info.buildId, /^\d{8}-\d{6}-(?:[a-f0-9]{7}|nogit)-[a-f0-9]{32}$/);
assert.equal(info.timezone, "Asia/Ho_Chi_Minh");
assert((await readFile("dist/index.html", "utf8")).includes(info.buildId));
assert(
  (
    await Promise.all(
      files
        .filter((file) => file.startsWith("dist/assets/"))
        .map((file) => readFile(file, "utf8")),
    )
  ).some((source) => source.includes(info.buildId)),
);
const sw = await readFile("dist/sw.js", "utf8");
assert(sw.includes("version")); // version metadata is network-only
assert(!sw.includes('url:"version.json"'));
assert(sw.includes("NetworkOnly"));
assert(sw.includes("api"));
const html = await readFile("dist/index.html", "utf8");
const precached = [...sw.matchAll(/url:"([^"]+)"/g)].map((entry) => entry[1]);
for (const chunk of ["charts", "csv-import", "xlsx-import"]) {
  assert(!html.includes(`/assets/${chunk}-`), `${chunk} loaded eagerly`);
  assert(
    !precached.some((url) => url.startsWith(`assets/${chunk}-`)),
    `${chunk} precached`,
  );
}
for (const chunk of [
  "Production",
  "DesignerQueue",
  "inter-vietnamese",
  "inter-latin",
]) {
  assert(
    precached.some((url) => url.startsWith(`assets/${chunk}-`)),
    `Missing offline core asset: ${chunk}`,
  );
}
assert(precached.includes("index.html"));
assert(!precached.some((url) => /^(?:api(?:\/|$)|version\.json$)/.test(url)));
const guard = await readFile("dist/sw-update-guard.js", "utf8");
assert(sw.includes("/sw-update-guard.js"));
assert(guard.includes("other-tabs"));
assert(guard.includes("stopImmediatePropagation"));
assert(
  (await readFile("dist/manifest.webmanifest", "utf8")).includes("standalone"),
);
console.log(
  "PASS SQL build graph / legacy-store exclusion / PWA network-only API contract.",
);
