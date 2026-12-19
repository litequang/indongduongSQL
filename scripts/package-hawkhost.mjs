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
      !/^(dist\/[\w./-]+\.(html|css|js|webmanifest|woff2|svg|txt)|server\/migrations\/\d{3}_[a-z_]+\.sql)$/.test(
        key,
      )
    )
      throw Error("Unexpected asset " + key);
    files[key] = readFileSync(key);
  }
}
const pkg = JSON.parse(readFileSync("package.json", "utf8"));
pkg.scripts = {
  "check:host": "node build/host-check.mjs",
  start: "node app.cjs",
  "db:migrate": "node build/migrate.mjs",
};
files["package.json"] = strToU8(JSON.stringify(pkg, null, 2));
writeFileSync(
  "build/indongduongSQL-hawkhost.zip",
  zipSync(files, { level: 7 }),
);
