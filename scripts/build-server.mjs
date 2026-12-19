import { build } from "esbuild";
await build({
  entryPoints: ["server.ts"],
  bundle: true,
  platform: "node",
  target: "node22",
  format: "cjs",
  packages: "external",
  outfile: "build/server.cjs",
  sourcemap: false,
});
await build({
  entryPoints: {
    migrate: "server/database/migrate-cli.ts",
    "host-check": "server/database/host-check.ts",
  },
  bundle: true,
  platform: "node",
  target: "node22",
  format: "esm",
  packages: "external",
  outdir: "build",
  outExtension: { ".js": ".mjs" },
});
