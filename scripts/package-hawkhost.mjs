import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { zipSync, strToU8 } from "fflate";
const files = {};
for (const path of [
  "app.cjs",
  "build/server.cjs",
  "build/migrate.mjs",
  "build/host-check.mjs",
  "package-lock.json",
  "THIRD_PARTY_NOTICES.md",
  "docs/CAI_HAWKHOST.md",
])
  files[path] = readFileSync(path);
for (const dir of ["dist", "server/migrations"]) {
  for (const name of readdirSync(dir, {
    recursive: true,
    withFileTypes: true,
  })) {
    if (!name.isFile()) continue;
    const key = (name.parentPath + "/" + name.name).replaceAll("\\", "/");
    if (
      key !== "dist/version.json" &&
      !/^(dist\/[\w./-]+\.(html|css|js|webmanifest|woff2|svg|txt)|server\/migrations\/\d{3}_[a-z_]+\.sql)$/.test(
        key,
      )
    )
      throw Error("Unexpected asset " + key);
    files[key] = readFileSync(key);
  }
}
const info = JSON.parse(readFileSync("dist/version.json", "utf8"));
if (
  !/^\d{8}\.\d{6}$/.test(info.version) ||
  !/^\d{8}-\d{6}-(?:[a-f0-9]{7}|nogit)-[a-f0-9]{32}$/.test(info.buildId)
)
  throw Error("Invalid build metadata; run npm run build first.");
if (!readFileSync("dist/index.html", "utf8").includes(info.buildId))
  throw Error("HTML and version.json do not match.");
if (
  !Object.entries(files).some(
    ([name, bytes]) =>
      name.startsWith("dist/assets/") &&
      name.endsWith(".js") &&
      bytes.toString().includes(info.buildId),
  )
)
  throw Error("Frontend bundle and version.json do not match.");
const pkg = JSON.parse(readFileSync("package.json", "utf8"));
pkg.scripts = {
  "check:host": "node build/host-check.mjs",
  start: "node app.cjs",
  "db:migrate": "node build/migrate.mjs",
};
files["package.json"] = strToU8(JSON.stringify(pkg, null, 2));
const zip = zipSync(files, { level: 7 });
const versioned = `build/indongduongSQL-hawkhost-v${info.version}-${info.buildId.slice(-6)}.zip`;
writeFileSync(versioned, zip);
writeFileSync("build/indongduongSQL-hawkhost.zip", zip);
console.log(versioned);
