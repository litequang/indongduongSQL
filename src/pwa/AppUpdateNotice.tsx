import { useEffect, useRef, useState } from "react";
import type { AppBuild } from "../../shared/app-build";
import { Button } from "../components/ui/button";
import {
  differentBuild,
  prepareAppUpdate,
  readServerBuild,
  runningBuild,
} from "./update";

const CHECK_INTERVAL = 5 * 60 * 1000;
const FOCUS_COOLDOWN = 30 * 1000;

export function AppUpdateNotice() {
  const current = runningBuild();
  const [remote, setRemote] = useState<AppBuild | null>(null);
  const [dismissed, setDismissed] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const applying = useRef(false);
  const lock = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!dismissed) return;
    const timer = setTimeout(() => setDismissed(""), CHECK_INTERVAL);
    return () => clearTimeout(timer);
  }, [dismissed]);
  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(""), 8000);
    return () => clearTimeout(timer);
  }, [feedback]);
  useEffect(() => {
    if (!current) return;
    let lastChecked = 0;
    let controller: AbortController | undefined;
    const check = async (manual = false) => {
      if (controller || applying.current) return;
      if (document.hidden || !navigator.onLine) {
        if (manual) setFeedback("Chưa có kết nối để kiểm tra phiên bản.");
        return;
      }
      if (!manual && Date.now() - lastChecked < FOCUS_COOLDOWN) return;
      if (manual) setFeedback("Đang kiểm tra phiên bản…");
      lastChecked = Date.now();
      const request = new AbortController();
      controller = request;
      const timeout = window.setTimeout(() => request.abort(), 10000);
      try {
        const build = await readServerBuild(request.signal);
        if (!request.signal.aborted && !applying.current && build) {
          const differs = differentBuild(current, build);
          setRemote(differs ? build : null);
          if (manual)
            setFeedback(differs ? "" : "Bạn đang dùng phiên bản trên máy chủ.");
        } else if (manual)
          setFeedback("Chưa kiểm tra được phiên bản. Hãy thử lại.");
      } catch {
        // Offline or a temporary host/deploy error: retain the current app.
        if (manual) setFeedback("Chưa kiểm tra được phiên bản. Hãy thử lại.");
      } finally {
        window.clearTimeout(timeout);
        controller = undefined;
      }
    };
    const onFocus = () => void check();
    const startup = window.setTimeout(onFocus, 3000);
    const interval = window.setInterval(onFocus, CHECK_INTERVAL);
    const onManual = () => {
      setDismissed("");
      void check(true);
    };
    window.addEventListener("idd-show-update", onManual);
    window.addEventListener("focus", onFocus);
    window.addEventListener("online", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      controller?.abort();
      window.clearTimeout(startup);
      window.clearInterval(interval);
      window.removeEventListener("idd-show-update", onManual);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("online", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [current]);
  if (!current) return null;
  if (!remote || remote.buildId === dismissed) {
    return feedback ? (
      <aside className="app-update-notice" aria-label="Kiểm tra phiên bản">
        <p role="status">{feedback}</p>
        <div className="app-update-actions">
          <Button variant="outline" onClick={() => setFeedback("")}>
            Đóng
          </Button>
        </div>
      </aside>
    ) : null;
  }

  async function update() {
    if (applying.current || !current) return;
    if (
      !window.confirm(
        "Bạn đã lưu xong công việc ở tab này và các cửa sổ khác chưa? Ứng dụng sẽ tải lại; nội dung chưa lưu có thể mất.",
      )
    )
      return;
    applying.current = true;
    setBusy(true);
    setError("");
    // The native modal prevents pointer/keyboard interaction with the rest of
    // the UI after the explicit saved-work confirmation, including dialogs.
    try {
      if (!lock.current?.showModal)
        throw new Error(
          "Trình duyệt chưa hỗ trợ cập nhật an toàn. Hãy lưu công việc và mở lại ứng dụng.",
        );
      lock.current.showModal();
      const latest = await readServerBuild(AbortSignal.timeout(10000));
      if (!latest)
        throw new Error(
          "Chưa kiểm tra được bản cập nhật. Thử lại khi mạng ổn định.",
        );
      if (!differentBuild(current, latest)) {
        setRemote(null);
        return;
      }
      await prepareAppUpdate();
      window.location.reload();
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Chưa cập nhật được. Vui lòng thử lại.",
      );
    } finally {
      lock.current?.close();
      applying.current = false;
      setBusy(false);
    }
  }

  return (
    <aside
      className="app-update-notice"
      aria-label="Cập nhật phiên bản ứng dụng"
    >
      <p role="status">
        <strong>
          {remote.version < current.version
            ? "Máy chủ đang dùng bản khác"
            : "Có phiên bản mới"}
        </strong>
        <span>
          v{remote.version} · {remote.buildId.slice(-6)}
        </span>
        <span>Lưu xong công việc trước khi cập nhật.</span>
      </p>
      {error && <p role="alert">{error}</p>}
      <dialog
        ref={lock}
        className="app-update-lock"
        aria-label="Đang cập nhật ứng dụng"
        onCancel={(event) => event.preventDefault()}
      >
        <p role="status">Đang chuẩn bị bản cập nhật…</p>
        <p>Ứng dụng sẽ tải lại khi sẵn sàng.</p>
      </dialog>
      <div className="app-update-actions">
        <Button disabled={busy} onClick={() => void update()}>
          {busy ? "Đang chuẩn bị…" : "Cập nhật"}
        </Button>
        <Button
          variant="outline"
          disabled={busy}
          onClick={() => {
            setFeedback("");
            setDismissed(remote.buildId);
          }}
        >
          Để sau
        </Button>
      </div>
    </aside>
  );
}
