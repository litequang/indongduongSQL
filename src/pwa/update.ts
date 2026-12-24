import type { AppBuild } from "../../shared/app-build";

declare const __APP_BUILD__: AppBuild | null;

// Vite inlines a JSON literal; retain a stable object across React re-renders.
const currentBuild =
  typeof __APP_BUILD__ === "undefined" ? null : __APP_BUILD__;

export function runningBuild(): AppBuild | null {
  return currentBuild;
}

// Only metadata produced by our build plugin is accepted. A proxy error page,
// development server, or incomplete deploy cannot trigger an update.
export function parseBuild(value: unknown): AppBuild | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  if (
    typeof v.version !== "string" ||
    !/^\d{8}\.\d{6}$/.test(v.version) ||
    typeof v.buildId !== "string" ||
    !/^\d{8}-\d{6}-(?:[a-f0-9]{7}|nogit)-[a-f0-9]{32}$/.test(v.buildId) ||
    !v.buildId.startsWith(v.version.replace(".", "-") + "-") ||
    typeof v.buildTime !== "string" ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+07:00$/.test(v.buildTime) ||
    !Number.isFinite(Date.parse(v.buildTime)) ||
    v.buildTime.slice(0, 19).replace(/[-:]/g, "").replace("T", ".") !==
      v.version ||
    v.timezone !== "Asia/Ho_Chi_Minh" ||
    !(
      v.commit === null ||
      (typeof v.commit === "string" && /^[a-f0-9]{7}$/.test(v.commit))
    )
  )
    return null;
  return value as AppBuild;
}

export function differentBuild(
  local: AppBuild | null,
  remote: AppBuild | null,
) {
  return !!local && !!remote && local.buildId !== remote.buildId;
}

export async function readServerBuild(
  signal?: AbortSignal,
): Promise<AppBuild | null> {
  const response = await fetch("/version.json", {
    cache: "no-store",
    credentials: "same-origin",
    headers: { Accept: "application/json" },
    signal,
  });
  if (!response.ok) return null;
  return parseBuild(await response.json().catch(() => null));
}

function waitWorker(worker: ServiceWorker, desired: ServiceWorkerState[]) {
  return new Promise<void>((resolve, reject) => {
    const done = (error?: Error) => {
      clearTimeout(timeout);
      worker.removeEventListener("statechange", check);
      if (error) reject(error);
      else resolve();
    };
    const check = () => {
      if (desired.includes(worker.state)) done();
      else if (worker.state === "redundant")
        done(new Error("Bản cập nhật không còn khả dụng."));
    };
    const timeout = setTimeout(
      () => done(new Error("Bản cập nhật chưa sẵn sàng. Vui lòng thử lại.")),
      15000,
    );
    worker.addEventListener("statechange", check);
    check();
  });
}

async function requestActivation(worker: ServiceWorker) {
  const reply = await new Promise<{ ok?: boolean; reason?: string }>(
    (resolve, reject) => {
      const channel = new MessageChannel();
      const finish = () => {
        clearTimeout(timeout);
        channel.port1.close();
      };
      const timeout = setTimeout(() => {
        finish();
        reject(new Error("Chưa thể kích hoạt bản mới. Vui lòng thử lại."));
      }, 6000);
      channel.port1.onmessage = (event) => {
        finish();
        resolve(event.data ?? {});
      };
      try {
        worker.postMessage({ type: "IDD_APPLY_UPDATE" }, [channel.port2]);
      } catch (error) {
        finish();
        reject(error);
      }
    },
  );
  if (!reply.ok) {
    throw new Error(
      reply.reason === "other-tabs"
        ? "Hãy lưu công việc và đóng các tab/cửa sổ ứng dụng khác trước khi cập nhật."
        : "Chưa thể xác nhận kích hoạt bản mới. Vui lòng thử lại.",
    );
  }
  await waitWorker(worker, ["activated"]);
}

// Called only after the user confirms all work has been saved. No listener
// reloads automatically on controllerchange/activation (including other tabs).
export async function prepareAppUpdate() {
  if (!("serviceWorker" in navigator)) return;
  const registration = await navigator.serviceWorker.getRegistration();
  if (!registration) return;
  // Do not leave the UI locked forever if a host deploy/network stalls.
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      registration.update(),
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(
          () => reject(new Error("Máy chủ chưa sẵn sàng. Vui lòng thử lại.")),
          20000,
        );
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
  const installing = registration.installing;
  if (installing)
    await waitWorker(installing, ["installed", "activating", "activated"]);
  if (registration.waiting) await requestActivation(registration.waiting);
  else if (registration.active?.state === "activating")
    await waitWorker(registration.active, ["activated"]);
}
