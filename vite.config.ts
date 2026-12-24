import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { defineConfig, type Plugin } from "vite";
import { VitePWA } from "vite-plugin-pwa";
import { appBuildVersion } from "./scripts/build-version-plugin";
// Collect the static import closure of the shell and common print workspaces.
const offlineChunks = new Set<string>();
function offlineManifest(): Plugin {
  return {
    name: "offline-shell-imports",
    generateBundle(_options, bundle) {
      offlineChunks.clear();
      function include(fileName: string) {
        if (offlineChunks.has(fileName)) return;
        offlineChunks.add(fileName);
        const item = bundle[fileName];
        if (item?.type === "chunk") item.imports.forEach(include);
      }
      for (const item of Object.values(bundle)) {
        if (
          item.type === "chunk" &&
          (item.isEntry ||
            (item.isDynamicEntry &&
              ["Production", "DesignerQueue"].includes(item.name)))
        )
          include(item.fileName);
      }
    },
  };
}
export default defineConfig({
  plugins: [
    appBuildVersion(),
    react(),
    tailwindcss(),
    offlineManifest(),
    VitePWA({
      registerType: "prompt",
      devOptions: { enabled: false },
      includeAssets: ["icon.svg"],
      manifest: {
        name: "Đông Dương — Quản lý xưởng in",
        short_name: "Đông Dương",
        description: "Không gian quản lý xưởng in",
        lang: "vi",
        theme_color: "#2563eb",
        background_color: "#f6f7f9",
        display: "standalone",
        start_url: "/",
        scope: "/",
        icons: [
          {
            src: "/icon.svg",
            sizes: "any",
            type: "image/svg+xml",
            purpose: "any",
          },
        ],
      },
      workbox: {
        globPatterns: [
          "**/*.{js,css,html,svg,webmanifest}",
          "assets/inter-{vietnamese,latin,latin-ext}-*.woff2",
        ],
        globIgnores: ["**/server.*"],
        manifestTransforms: [
          async (entries) => ({
            manifest: entries.filter(
              ({ url }) =>
                !url.startsWith("assets/") ||
                !url.endsWith(".js") ||
                offlineChunks.has(url),
            ),
            warnings: [],
          }),
        ],
        importScripts: ["/sw-update-guard.js"],
        navigateFallback: "/index.html",
        navigateFallbackDenylist: [/^\/api(?:\/|$)/, /^\/version\.json$/],
        runtimeCaching: [
          { urlPattern: /\/api(?:\/|$)/, handler: "NetworkOnly" },
          { urlPattern: /\/version\.json$/, handler: "NetworkOnly" },
          {
            // Only immutable, same-origin public build files; never API or photos.
            urlPattern: ({ url, sameOrigin }) =>
              sameOrigin &&
              !url.search &&
              /^\/assets\/[\w-]+-[\w-]{8}\.(?:js|css|woff2)$/.test(
                url.pathname,
              ),
            handler: "CacheFirst",
            options: {
              cacheName: "idd-static-assets-v1",
              cacheableResponse: { statuses: [200] },
              expiration: { maxEntries: 80, maxAgeSeconds: 30 * 24 * 60 * 60 },
            },
          },
        ],
        cleanupOutdatedCaches: true,
        clientsClaim: false,
        skipWaiting: false,
      },
    }),
  ],
  resolve: { alias: { "@": path.resolve("src") } },
  build: {
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        onlyExplicitManualChunks: true,
        manualChunks(id) {
          if (id.includes("node_modules")) {
            if (
              /recharts|d3-|victory-vendor|@reduxjs|react-redux|redux|reselect|immer|decimal\.js-light|tiny-invariant|eventemitter3/.test(
                id,
              )
            )
              return "charts";
            if (id.includes("/node_modules/papaparse/")) return "csv-import";
            if (
              /\/node_modules\/(?:read-excel-file|fflate|saxen|unzipper-esm|worker-f)\//.test(
                id,
              )
            )
              return "xlsx-import";
          }
        },
      },
    },
  },
});
