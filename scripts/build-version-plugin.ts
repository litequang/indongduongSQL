import type { Plugin } from "vite";
import { createBuildInfo } from "./build-info";
import type { AppBuild } from "../shared/app-build";

export function appBuildVersion(): Plugin {
  let info: AppBuild | null = null;
  return {
    name: "indongduong-app-build",
    config(config, { command }) {
      if (command === "build") {
        info = createBuildInfo(config.root ?? process.cwd());
      }
      return { define: { __APP_BUILD__: JSON.stringify(info) } };
    },
    transformIndexHtml() {
      return info
        ? [
            {
              tag: "meta",
              attrs: { name: "app-build", content: info.buildId },
              injectTo: "head",
            },
          ]
        : [];
    },
    generateBundle() {
      if (!info) throw new Error("Missing build metadata");
      this.emitFile({
        type: "asset",
        fileName: "version.json",
        source: JSON.stringify(info, null, 2) + "\n",
      });
    },
  };
}
