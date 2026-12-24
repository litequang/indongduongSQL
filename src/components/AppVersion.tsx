import type { AppBuild } from "../../shared/app-build";

declare const __APP_BUILD__: AppBuild | null;

// This value comes from the currently executing bundle, not a network request.
// An old installed PWA therefore never claims it is the new server release.
export function AppVersion({ className = "" }: { className?: string }) {
  const build = __APP_BUILD__;
  return (
    <span
      className={`app-version ${className}`.trim()}
      title={
        build
          ? `Build: ${build.buildTime} · Git: ${build.commit ?? "không có"} · ID: ${build.buildId}`
          : "Môi trường phát triển (chưa build)"
      }
      data-testid="app-version"
      data-build-id={build?.buildId}
    >
      {build ? `v${build.version} · ${build.buildId.slice(-6)}` : "DEV"}
    </span>
  );
}
