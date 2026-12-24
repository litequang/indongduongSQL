import { runningBuild } from "../pwa/update";

// This value comes from the currently executing bundle, not a network request.
// An old installed PWA therefore never claims it is the new server release.
export function AppVersion({ className = "" }: { className?: string }) {
  const build = runningBuild();
  const Component = build ? "button" : "span";
  return (
    <Component
      {...(build
        ? {
            type: "button",
            onClick: () => window.dispatchEvent(new Event("idd-show-update")),
          }
        : {})}
      className={`app-version ${className}`.trim()}
      title={
        build
          ? `Build: ${build.buildTime} · Git: ${build.commit ?? "không có"} · ID: ${build.buildId} · Bấm để xem cập nhật`
          : "Môi trường phát triển (chưa build)"
      }
      data-testid="app-version"
      data-build-id={build?.buildId}
    >
      {build ? `v${build.version} · ${build.buildId.slice(-6)}` : "DEV"}
    </Component>
  );
}
