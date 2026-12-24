import {
  useImperativeHandle,
  useRef,
  type Ref,
  useEffect,
  useId,
  useState,
} from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useAuth } from "../../context/AuthContext";
import { api, json } from "../../services/api";
import { deviceDraft } from "../../services/device-drafts";
import { Button } from "../ui/button";
import { Message } from "../common";

export function PrivateImage({
  id,
  alt,
  thumbnail = false,
  lazy = thumbnail,
}: {
  id?: string | null;
  alt: string;
  thumbnail?: boolean;
  lazy?: boolean;
}) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const { user } = useAuth();
  const placeholder = useRef<HTMLParagraphElement>(null);
  const [nearViewport, setNearViewport] = useState(false);
  useEffect(() => {
    if (!lazy || nearViewport || !id) return;
    if (!placeholder.current || typeof IntersectionObserver === "undefined") {
      setNearViewport(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setNearViewport(true);
          observer.disconnect();
        }
      },
      { rootMargin: "160px" },
    );
    observer.observe(placeholder.current);
    return () => observer.disconnect();
  }, [id, lazy, nearViewport]);
  useEffect(() => {
    if (!id || (lazy && !nearViewport)) return;
    let alive = true;
    let objectUrl = "";
    const controller = new AbortController();
    const waitForPreview = () =>
      new Promise<void>((resolve, reject) => {
        const cancel = () => {
          window.clearTimeout(timer);
          reject(controller.signal.reason);
        };
        const timer = window.setTimeout(() => {
          controller.signal.removeEventListener("abort", cancel);
          resolve();
        }, 3000);
        controller.signal.addEventListener("abort", cancel, { once: true });
        if (controller.signal.aborted) cancel();
      });
    async function readImage() {
      for (let attempt = 0; ; attempt++) {
        const response = await fetch(
          "/api/images/" + id + (thumbnail ? "/thumbnail" : "/content"),
          {
            cache: "no-store",
            credentials: "same-origin",
            signal: controller.signal,
          },
        );
        if (response.ok) return response.blob();
        // Busy preview workers are temporary. Never silently load the full
        // original on the list or retry an authorization/integrity failure.
        if (thumbnail && response.status === 503 && attempt < 2) {
          const body = await response.json().catch(() => null);
          if (body?.error?.code === "THUMBNAIL_BUSY") {
            await waitForPreview();
            continue;
          }
        }
        throw new Error("Không đọc được ảnh riêng tư.");
      }
    }
    void readImage()
      .then((blob) => {
        if (alive) {
          objectUrl = URL.createObjectURL(blob);
          setUrl(objectUrl);
        }
      })
      .catch(() => {
        if (alive)
          setError(
            thumbnail
              ? "Chưa tải được ảnh xem trước. Mở mẫu để xem ảnh."
              : "Ảnh chưa sẵn sàng hoặc quyền truy cập đã thay đổi.",
          );
      });
    return () => {
      alive = false;
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      setUrl("");
      setError("");
    };
  }, [id, user?.id, thumbnail, lazy, nearViewport]);
  if (!id) return null;
  return url ? (
    <img className="private-image" src={url} alt={alt} />
  ) : (
    <p ref={placeholder} role="status">
      {error || "Đang tải ảnh…"}
    </p>
  );
}
export type ImageHandle = { resolve: () => Promise<string | null> };
export function ImageAttachment({
  initialFile,
  onFileChange,
  uploadRef,
  targetType,
  targetId,
  slot,
  value,
  onChange,
}: {
  initialFile?: File;
  onFileChange?: (file: File | null) => void;
  uploadRef: Ref<ImageHandle>;
  targetType: "DESIGN" | "PRODUCTION" | "AVATAR" | "REPRINT";
  targetId: string;
  slot: string;
  value?: string | null;
  onChange: (id: string | null) => void;
}) {
  const { user } = useAuth();
  const inputId = useId();
  const [file, setLocalFile] = useState<File | null>(initialFile ?? null);
  function setFile(next: File | null) {
    setLocalFile(next);
    onFileChange?.(next);
  }
  const [notice, setNotice] = useState("");
  const [ticket, setTicket] = useState("");
  const pending = useRef<Promise<string> | null>(null);
  const selected = useRef(!!initialFile);
  const status = useQuery({
    queryKey: ["storage-status"],
    queryFn: () =>
      api<{ enabled: boolean; provider?: "host" | "r2" }>("/storage/status"),
  });
  useEffect(() => {
    let alive = true;
    void deviceDraft(user!.id, targetId, slot)
      .then((f) => {
        if (alive && f && !selected.current) {
          setLocalFile(f);
          setNotice("Đã khôi phục nháp ảnh trên thiết bị này.");
        }
      })
      .catch(() => {
        if (alive) setNotice("Thiết bị không cho phép lưu nháp ảnh.");
      });
    return () => {
      alive = false;
    };
  }, [user?.id, targetId, slot]);
  const upload = useMutation({
    mutationFn: async () => {
      if (!file) throw new Error("Chọn ảnh trước khi tải.");
      const id = ticket || crypto.randomUUID();
      setTicket(id);
      await api("/images", {
        method: "POST",
        body: json({ id, targetType, targetId }),
      });
      const result = await api<{ registryId: string }>(
        "/images/" + id + "/content",
        {
          method: "PUT",
          headers: { "Content-Type": file.type },
          body: file,
        },
      );
      if (result.registryId !== id)
        throw new Error("Máy chủ chưa xác nhận ảnh. Vui lòng thử lại.");
      onChange(id);
      let cleared = true;
      await deviceDraft(user!.id, targetId, slot, null).catch(() => {
        cleared = false;
      });
      setFile(null);
      setNotice(
        cleared
          ? "Ảnh đã xác minh. Lưu bản ghi để gắn ảnh."
          : "Ảnh đã xác minh. Lưu bản ghi để gắn ảnh. Không xóa được nháp thiết bị; kiểm tra quyền lưu trữ của trình duyệt.",
      );
      return id;
    },
  });
  function uploadOnce() {
    pending.current ??= upload.mutateAsync().finally(() => {
      pending.current = null;
    });
    return pending.current;
  }
  useImperativeHandle(uploadRef, () => ({
    resolve: () =>
      pending.current ??
      (file && selected.current
        ? uploadOnce()
        : Promise.resolve(value ?? null)),
  }));
  return (
    <div className="image-attachment">
      <PrivateImage id={value} alt="Ảnh đính kèm" />
      <label htmlFor={inputId}>Ảnh JPEG / PNG / WebP · tối đa 5 MiB</label>
      <input
        id={inputId}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        disabled={upload.isPending}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          e.target.value = "";
          selected.current = true;
          upload.reset();
          setFile(null);
          setTicket("");
          if (
            !["image/jpeg", "image/png", "image/webp"].includes(f.type) ||
            f.size > 5 * 1024 * 1024
          ) {
            setNotice("Chọn ảnh hợp lệ tối đa 5 MiB.");
            return;
          }
          setFile(f);
          setNotice(
            "Ảnh sẽ tự tải khi bạn lưu biểu mẫu. Bản nháp trên thiết bị chỉ lưu trên máy này.",
          );
        }}
      />
      {file && <p>{file.name}</p>}
      <div className="dialog-actions">
        <Button
          type="button"
          variant="outline"
          disabled={!file || upload.isPending}
          onClick={() =>
            void deviceDraft(user!.id, targetId, slot, file)
              .then(() =>
                setNotice(
                  "Đã lưu nháp ảnh trên thiết bị. Mở lại cùng bản nháp đã lưu để khôi phục; đăng xuất sẽ xóa nháp thiết bị.",
                ),
              )
              .catch(() =>
                setNotice(
                  "Không lưu được nháp: kiểm tra quyền hoặc dung lượng thiết bị.",
                ),
              )
          }
        >
          Lưu nháp ảnh trên thiết bị
        </Button>
        <Button
          type="button"
          disabled={!file || upload.isPending}
          onClick={() => void uploadOnce().catch(() => {})}
        >
          {upload.isPending ? "Đang xác minh…" : "Tải và xác minh ảnh"}
        </Button>
        {file && (
          <Button
            type="button"
            variant="ghost"
            disabled={upload.isPending}
            onClick={() => {
              setFile(null);
              setTicket("");
              upload.reset();
              setNotice("");
            }}
          >
            Hủy chọn ảnh
          </Button>
        )}
        {value && !file && (
          <Button type="button" variant="ghost" onClick={() => onChange(null)}>
            Bỏ ảnh khỏi phiên bản mới
          </Button>
        )}
      </div>
      {status.data?.enabled && status.data.provider && (
        <p>
          Ảnh lưu riêng trên{" "}
          {status.data.provider === "host" ? "hosting" : "R2"}.
        </p>
      )}

      {(notice || upload.error) && (
        <Message>{upload.error?.message || notice}</Message>
      )}
    </div>
  );
}
