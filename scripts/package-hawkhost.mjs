import { readFileSync, writeFileSync, readdirSync, lstatSync } from "node:fs";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import path from "node:path";
import { zipSync, strToU8, unzipSync, strFromU8 } from "fflate";

const staticPaths = [
  "app.cjs",
  "build/server.cjs",
  "build/migrate.mjs",
  "build/host-check.mjs",
  "package-lock.json",
  "THIRD_PARTY_NOTICES.md",
  "docs/CAI_HAWKHOST.md",
  "docs/OPERATIONS.md",
  "docs/RELEASE_WORKFLOW.md",
];
const knownDist = new Set([
  "dist/index.html",
  "dist/version.json",
  "dist/manifest.webmanifest",
  "dist/registerSW.js",
  "dist/sw.js",
  "dist/sw-update-guard.js",
  "dist/icon.svg",
  "dist/press.svg",
  "dist/Inter-OFL.txt",
]);
const isGeneratedPath = (key) =>
  knownDist.has(key) ||
  /^dist\/workbox-[a-f0-9]+\.js$/.test(key) ||
  /^dist\/assets\/[A-Za-z0-9_][\w.-]*-[A-Za-z0-9_-]{8}\.(js|css|woff2|svg)$/.test(
    key,
  ) ||
  /^server\/migrations\/\d{3}_[a-z_]+\.sql$/.test(key);
const sha256 = (data) => createHash("sha256").update(data).digest("hex");
const sourceShaPattern = /^[a-f0-9]{40}$/;

function assertMetadata(info) {
  if (
    !/^\d{8}\.\d{6}$/.test(info.version) ||
    !/^\d{8}-\d{6}-(?:[a-f0-9]{7}|nogit)-[a-f0-9]{32}$/.test(info.buildId) ||
    !info.buildId.startsWith(info.version.replace(".", "-") + "-") ||
    info.buildId.split("-")[2] !== (info.commit ?? "nogit") ||
    typeof info.buildTime !== "string" ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+07:00$/.test(info.buildTime) ||
    !Number.isFinite(Date.parse(info.buildTime)) ||
    info.buildTime.slice(0, 19).replace(/[-:]/g, "").replace("T", ".") !==
      info.version ||
    info.timezone !== "Asia/Ho_Chi_Minh" ||
    (info.sourceSha !== null &&
      (!sourceShaPattern.test(info.sourceSha) ||
        info.sourceSha.slice(0, 7) !== info.commit))
  )
    throw Error("Invalid build metadata; run npm run build first.");
}

export function packageHawkhost(
  root = process.cwd(),
  { expectedSha = null, currentSha = null } = {},
) {
  const files = Object.create(null);
  const read = (key) => {
    const parts = key.split("/");
    for (let i = 1; i < parts.length; i++) {
      if (!lstatSync(path.join(root, ...parts.slice(0, i))).isDirectory())
        throw Error("Unexpected asset " + key);
    }
    const file = path.join(root, key);
    if (!lstatSync(file).isFile()) throw Error("Expected regular file " + key);
    return readFileSync(file);
  };
  for (const key of staticPaths) files[key] = read(key);
  // Walk only the two approved directories. Symlinks are refused instead of
  // following them (including linked directories), and unknown paths fail.
  function collect(directory) {
    if (!lstatSync(path.join(root, directory)).isDirectory())
      throw Error("Expected regular directory " + directory);
    for (const name of readdirSync(path.join(root, directory), {
      withFileTypes: true,
    })) {
      const key = directory + "/" + name.name;
      if (name.isDirectory()) collect(key);
      else {
        if (!name.isFile() || !isGeneratedPath(key))
          throw Error("Unexpected asset " + key);
        files[key] = read(key);
      }
    }
  }
  collect("dist");
  collect("server/migrations");

  const info = JSON.parse(strFromU8(files["dist/version.json"]));
  assertMetadata(info);
  if (
    (currentSha && info.sourceSha !== currentSha) ||
    (expectedSha &&
      (!sourceShaPattern.test(expectedSha) ||
        currentSha !== expectedSha ||
        info.sourceSha !== expectedSha))
  )
    throw Error("Build Git source does not match checkout/release SHA.");
  if (!strFromU8(files["dist/index.html"]).includes(info.buildId))
    throw Error("HTML and version.json do not match.");
  if (
    !Object.entries(files).some(
      ([name, bytes]) =>
        name.startsWith("dist/assets/") &&
        name.endsWith(".js") &&
        strFromU8(bytes).includes(info.buildId),
    )
  )
    throw Error("Frontend bundle and version.json do not match.");
  const pkg = JSON.parse(strFromU8(read("package.json")));
  pkg.scripts = {
    "check:host": "node build/host-check.mjs",
    start: "node app.cjs",
    "db:migrate": "node build/migrate.mjs",
  };
  files["package.json"] = strToU8(JSON.stringify(pkg, null, 2));
  const manifest = {
    schema: 1,
    sourceSha: info.sourceSha,
    version: info.version,
    buildId: info.buildId,
    buildTime: info.buildTime,
    timezone: info.timezone,
    commit: info.commit,
    files: Object.fromEntries(
      Object.entries(files).map(([key, bytes]) => [
        key,
        { sha256: sha256(bytes), size: bytes.length },
      ]),
    ),
  };
  files["release-manifest.json"] = strToU8(JSON.stringify(manifest, null, 2));
  const zip = zipSync(files, { level: 7 });
  // Check the archive actually contains the verified bytes before returning it.
  const unpacked = unzipSync(zip);
  if (
    Object.keys(unpacked).length !== Object.keys(files).length ||
    Object.entries(files).some(
      ([key, data]) => !unpacked[key] || sha256(unpacked[key]) !== sha256(data),
    )
  )
    throw Error("Packaged ZIP differs from verified build.");
  const filename = `indongduongSQL-hawkhost-v${info.version}-${info.buildId.slice(-6)}.zip`;
  return { zip, filename, sha256: sha256(zip), manifest };
}

if (
  process.argv[1] &&
  pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url
) {
  const ci = process.argv.includes("--ci");
  let currentSha = null;
  try {
    currentSha = execFileSync("git", ["rev-parse", "HEAD"], {
      encoding: "utf8",
    }).trim();
  } catch {
    if (ci) throw Error("Git checkout is required for CI release packaging.");
  }
  if (ci && !process.env.GITHUB_SHA)
    throw Error("GITHUB_SHA is required for CI release packaging.");
  const result = packageHawkhost(process.cwd(), {
    currentSha,
    expectedSha: ci ? process.env.GITHUB_SHA : null,
  });
  const output = path.join("build", result.filename);
  writeFileSync(output, result.zip);
  if (!ci) {
    writeFileSync("build/indongduongSQL-hawkhost.zip", result.zip);
  } else {
    // Outputs are constrained by metadata validation above, never repository text.
    if (!process.env.GITHUB_OUTPUT)
      throw Error("GITHUB_OUTPUT is required for CI release packaging.");
    const lines = [
      "filename=" + result.filename,
      "sha256=" + result.sha256,
      "version=" + result.manifest.version,
      "build_id=" + result.manifest.buildId,
      "source_sha=" + result.manifest.sourceSha,
    ];
    writeFileSync(process.env.GITHUB_OUTPUT, lines.join("\n") + "\n", {
      flag: "a",
    });
  }
  console.log(output);
}
