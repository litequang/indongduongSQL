import {
  ArrowLeft,
  Zap,
  ChevronDown,
  ClipboardPlus,
  Scissors,
  Tags,
  Plus,
  X,
  Save,
  Send,
  Settings2,
  Package,
  Layers,
} from "lucide-react";
import { useRef, useState, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Page, User } from "../../../shared/contracts";
import {
  productionFields,
  type ProductionInput,
  type ProductionDetail,
  type ProductionOrder,
  type DesignerItem,
} from "../../../shared/production";
import { parseQuickOrderText } from "../../../shared/quick-order-parser";
import { findUniquePrinterMatch } from "../../../shared/printer-matching";
import { api } from "../../services/api";
import { useConfig } from "../../context/ConfigContext";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { FormField, Message, PageHeader } from "../common";
import { endpoint, write } from "../business/common";
import {
  type ImageHandle,
  ImageAttachment,
  PrivateImage,
} from "../private/ImageAttachment";
import { createSynchronousSubmissionLock } from "../../../shared/submission-lock";
import { useAccess } from "../../services/access";

export function seedFromQueue(items: DesignerItem[]): ProductionInput {
  return productionFields.parse({
    title:
      items
        .map((i) => i.productName)
        .join(" + ")
        .slice(0, 150) || "Lệnh sản xuất",
    instructionRaw: items
      .map((i) => i.instructionRaw)
      .filter(Boolean)
      .join("\n")
      .slice(0, 5000),
    totalSheets: 0,
    isUrgent: items.some((i) => i.isUrgent),
    items: items.map((i) => ({
      id: crypto.randomUUID(),
      productName: i.productName,
      quantity: i.remainingQuantity,
      designVersionId: i.designVersionId,
      allocations: [
        {
          id: crypto.randomUUID(),
          salesItemId: i.id,
          quantity: i.remainingQuantity,
        },
      ],
    })),
  });
}
export function seedFromRun(
  detail: ProductionDetail,
  kind: "REPRINT" | "SUPPLEMENTAL",
): ProductionInput {
  const input = productionFields.parse(
    Object.fromEntries(
      Object.keys(productionFields.shape).map((key) => [
        key,
        detail.order[key as keyof ProductionInput],
      ]),
    ),
  );
  return {
    ...input,
    title:
      (kind === "REPRINT" ? "In lại · " : "In bổ sung · ") +
      detail.order.title.slice(0, 120),
    sourceOrderId: detail.order.id,
    runKind: kind,
    runReason: "",
    items: input.items.map((i) => ({
      ...i,
      id: crypto.randomUUID(),
      allocations: i.allocations
        .filter((a) => a.kind === "OUTPUT")
        .map((a) => ({
          ...a,
          id: crypto.randomUUID(),
          kind: kind === "REPRINT" ? "REPRINT" : "OUTPUT",
          sourceAllocationId: kind === "REPRINT" ? a.id : null,
        })),
    })),
    printImages: input.printImages.map((i) => ({
      ...i,
      id: crypto.randomUUID(),
      imageRegistryId: null,
    })),
  };
}
export function useProductionUsers() {
  return useQuery({
    queryKey: ["users", "production-directory"],
    queryFn: () =>
      api<Page<User>>(
        endpoint("users", {
          active: "true",
          pageSize: 100,
          sort: "name",
          direction: "asc",
        }),
      ),
  });
}
function QuickPreview({ file }: { file: File }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    const url = URL.createObjectURL(file);
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return src ? <img src={src} alt={file.name} /> : null;
}

export function QuickComposer({
  seed,
  draft,
  onSaved,
  onCancel,
}: {
  seed?: ProductionInput;
  draft?: ProductionDetail;
  onSaved: (detail: ProductionDetail) => void;
  onCancel: () => void;
}) {
  const { settings } = useConfig();
  const client = useQueryClient();
  const users = useProductionUsers();
  const [id] = useState(() => draft?.order.id ?? crypto.randomUUID());
  const [base, setInput] = useState<ProductionInput>(
    () =>
      seed ??
      productionFields.parse({ title: "Lệnh sản xuất", totalSheets: 0 }),
  );
  const [saved, setSaved] = useState<ProductionDetail | undefined>(draft);
  const [notice, setNotice] = useState("");
  const [expanded, setExpanded] = useState(!!seed || !!draft);
  const [manual, setManual] = useState(new Set<keyof ProductionInput>());
  const [files, setFiles] = useState<Record<string, File>>({});
  const [customTags, setCustomTags] = useState<string>();

  const automatic =
    (!draft && (!seed || seed.runKind === "NORMAL")) ||
    manual.has("instructionRaw");
  const parsed = parseQuickOrderText(automatic ? base.instructionRaw : "", {
    paperTypes: settings?.paperTypes,
  });
  const match = parsed.printerName
    ? findUniquePrinterMatch(parsed.printerName, users.data?.items ?? [])
    : undefined;
  const input = { ...base };
  function fill<K extends keyof ProductionInput>(
    key: K,
    value: ProductionInput[K] | undefined,
  ) {
    if (value !== undefined && !manual.has(key)) input[key] = value;
  }
  fill("totalSheets", parsed.quantity);
  fill("paperType", parsed.paperType);
  fill("paperGsm", parsed.paperGsm);
  fill("paperWidth", parsed.paperWidth);
  fill("paperHeight", parsed.paperHeight);
  fill("plateType", parsed.plateType);
  fill("plateNote", parsed.plateNote);
  fill("color", parsed.color);
  fill("reference", parsed.sapoCode);
  if (
    parsed.printerName ||
    (manual.has("instructionRaw") && seed?.instructionRaw.includes("@"))
  )
    fill("printerId", match?.id ?? null);
  if (!seed && base.instructionRaw.trim())
    fill("title", (parsed.note || base.instructionRaw.trim()).slice(0, 150));
  const tagsText = customTags ?? (parsed.tags ?? input.tags).join(", ");
  const printer = users.data?.items.find((u) => u.id === input.printerId);
  const quickImage = input.printImages[0];
  if (
    quickImage &&
    !manual.has("printImages") &&
    (!seed?.printImages.length ||
      (input.printImages.length === 1 && manual.has("instructionRaw")))
  ) {
    input.printImages = input.printImages.map((v, n) =>
      n ? v : { ...v, sheetCount: input.totalSheets },
    );
  }

  const uploadQuick = (list: File[]) => {
    if (!list.length) return;
    if (
      list.some(
        (f) =>
          !["image/png", "image/jpeg", "image/webp"].includes(f.type) ||
          f.size > 5 * 1024 * 1024,
      ) ||
      list.length + input.printImages.length > 30
    ) {
      setNotice(
        "Chọn JPEG, PNG hoặc WebP tối đa 5 MiB mỗi ảnh, tối đa 30 bình bài.",
      );
      return;
    }
    const added = list.map((file, n) => ({
      id: crypto.randomUUID(),
      label: file.name.slice(0, 150) || "Bình bài",
      note: "",
      sheetCount: !n && !input.printImages.length ? input.totalSheets : 0,
    }));
    setFiles((prev) => ({
      ...prev,
      ...Object.fromEntries(added.map((v, n) => [v.id, list[n]])),
    }));
    setInput((prev) => ({
      ...prev,
      printImages: [...prev.printImages, ...added],
    }));
    if (input.printImages.length + added.length > 1) setExpanded(true);
    setNotice("");
  };
  function removeImage(imageId: string) {
    setFiles((prev) => {
      const next = { ...prev };
      delete next[imageId];
      return next;
    });
    setInput((prev) => ({
      ...prev,
      printImages: prev.printImages.filter((v) => v.id !== imageId),
    }));
    setNotice("");
  }
  function chooseImages() {
    const picker = document.createElement("input");
    picker.type = "file";
    picker.accept = "image/png,image/jpeg,image/webp";
    picker.multiple = true;
    picker.onchange = () => uploadQuick(Array.from(picker.files ?? []));
    picker.click();
  }
  const access = useAccess();
  const lock = useRef(createSynchronousSubmissionLock());
  const attachments = useRef(new Map<string, ImageHandle>());
  const createPayload = useRef<ProductionInput | null>(null);
  const dispatchKey = useRef(crypto.randomUUID());
  const sources = useQuery({
    queryKey: ["production_orders", "sources"],
    queryFn: () =>
      api<Page<ProductionOrder>>(
        endpoint("production-orders", { pageSize: 100 }),
      ),
  });
  const queue = useQuery({
    queryKey: ["designer_queue", "composer"],
    queryFn: () =>
      api<Page<DesignerItem>>(endpoint("designer-queue", { pageSize: 100 })),
    enabled: true,
    retry: false,
  });
  const field = <K extends keyof ProductionInput>(
    key: K,
    value: ProductionInput[K],
  ) => {
    setManual((prev) => (prev.has(key) ? prev : new Set(prev).add(key)));
    setInput((s) => ({ ...s, [key]: value }));
    setNotice("");
  };
  const save = useMutation({
    mutationFn: async (send: boolean) => {
      if (!lock.current.tryAcquire()) return;
      try {
        if (
          input.printImages.length &&
          input.printImages.reduce((sum, v) => sum + v.sheetCount, 0) !==
            input.totalSheets
        ) {
          setExpanded(true);
          throw new Error(
            "Kiểm tra bình bài. Tổng số tờ các bình bài phải bằng tổng tờ in.",
          );
        }
        const candidate = productionFields.parse({
          ...input,
          printImages: input.printImages.map((image) => ({
            ...image,
            imageRegistryId: image.imageRegistryId ?? null,
          })),
          tags: tagsText
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        });
        for (const image of candidate.printImages) {
          const handle = attachments.current.get(image.id);
          if (handle) image.imageRegistryId = await handle.resolve();
        }
        let result = saved;
        if (result) {
          const remote = await api<ProductionDetail>(
            "/production-orders/" + id,
          );
          if (remote.order.status !== "DRAFT") {
            const officialInput = productionFields.parse(
              Object.fromEntries(
                Object.keys(productionFields.shape).map((key) => [
                  key,
                  remote.order[key as keyof ProductionInput],
                ]),
              ),
            );
            if (JSON.stringify(officialInput) !== JSON.stringify(candidate))
              throw new Error(
                "Lệnh đã được phát hành. Nội dung đang nhập được giữ tại đây; mở lệnh chính thức để xem và tạo revision hoặc lượt in mới.",
              );
            onSaved(remote);
            return;
          }
          if (remote.order.version !== result.order.version)
            throw new Error(
              "Nháp đã được sửa ở cửa sổ khác. Nội dung đang nhập vẫn được giữ; mở lại nháp để đối chiếu trước khi lưu.",
            );
        }
        if (!result) {
          // Preserve the exact first payload through a lost response; recover before applying later edits.
          createPayload.current ??= candidate;
          result = await write<ProductionDetail>("production-orders", {
            id,
            ...createPayload.current,
          });
          setSaved(result);
          createPayload.current = null;
        }
        const current = productionFields.parse(
          Object.fromEntries(
            Object.keys(productionFields.shape).map((key) => [
              key,
              result!.order[key as keyof ProductionInput],
            ]),
          ),
        );
        if (JSON.stringify(current) !== JSON.stringify(candidate)) {
          result = await write<ProductionDetail>(
            "production-orders/" + id,
            { ...candidate, version: result.order.version },
            "PATCH",
          );
          setSaved(result);
          dispatchKey.current = crypto.randomUUID();
        }
        if (send) {
          result = await write<ProductionDetail>(
            "production-orders/" + id + "/dispatch",
            { version: result.order.version, requestId: dispatchKey.current },
          );
          onSaved(result);
        } else setNotice("Đã lưu nháp trên máy chủ. Có thể khôi phục sau F5.");
        void client.invalidateQueries({ queryKey: ["production_orders"] });
        void client.invalidateQueries({ queryKey: ["designer_queue"] });
      } finally {
        lock.current.release();
      }
    },
  });
  const addProduct = () => {
    setExpanded(true);
    field("items", [
      ...input.items,
      {
        id: crypto.randomUUID(),
        productName: "Sản phẩm",
        quantity: 0,
        requiresFinishing: true,
        note: "",
        designVersionId: null,
        allocations: [],
      },
    ]);
    requestAnimationFrame(() =>
      document.getElementById("item-name-" + input.items.length)?.focus(),
    );
  };
  const chips = [
    input.totalSheets
      ? input.totalSheets.toLocaleString("vi-VN") + " tờ"
      : "Chưa có số tờ",
    [input.paperType, input.paperGsm].filter(Boolean).join(" "),
    input.paperWidth && input.paperHeight
      ? input.paperWidth + " × " + input.paperHeight + " cm"
      : "",
    input.color && "Màu " + input.color,
    printer
      ? "@" + printer.name
      : parsed.printerName
        ? "Chọn lại thợ"
        : "Chưa chọn thợ",
    {
      NEW: "Kẽm mới",
      OLD: "Kẽm cũ",
      NONE: "Không kẽm",
      UNKNOWN: "Chưa rõ kẽm",
    }[input.plateType],
    input.items.length ? input.items.length + " sản phẩm" : "",
    input.isUrgent ? "Lệnh khẩn" : "",
  ];
  const updateItem = (
    index: number,
    patch: Partial<ProductionInput["items"][number]>,
  ) =>
    field(
      "items",
      input.items.map((i, n) => (n === index ? { ...i, ...patch } : i)),
    );
  const selectSource = (index: number, salesItemId: string) => {
    const s = queue.data?.items.find((i) => i.id === salesItemId);
    if (s)
      updateItem(index, {
        productName: s.productName,
        quantity: s.remainingQuantity,
        designVersionId: s.designVersionId,
        allocations: [
          {
            id: crypto.randomUUID(),
            salesItemId: s.id,
            quantity: s.remainingQuantity,
            kind: "OUTPUT",
            sourceAllocationId: null,
          },
        ],
      });
  };
  return (
    <>
      <PageHeader
        title={saved ? "Sửa lệnh nháp" : "Tạo lệnh sản xuất"}
        description="Số tờ in và số lượng sản phẩm được tính riêng."
        actions={
          <Button variant="outline" onClick={onCancel}>
            <ArrowLeft /> Quay lại danh sách
          </Button>
        }
      />
      <form
        className="composer form-stack"
        onInvalidCapture={() => setExpanded(true)}
        onPaste={(e) => {
          const images = Array.from(e.clipboardData.files).filter((f) =>
            f.type.startsWith("image/"),
          );
          if (images.length && !save.isPending) {
            e.preventDefault();
            uploadQuick(images);
          }
        }}
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate(false);
        }}
      >
        <fieldset
          disabled={
            save.isPending ||
            access.data?.permissions.canCreateProductionOrder !== true
          }
          className="form-stack"
        >
          <legend className="sr-only">Thông tin lệnh</legend>
          <section className="qp-card">
            <header className="qp-head">
              <h2>
                <Zap size={19} fill="currentColor" />
                Ra lệnh sản xuất siêu tốc
              </h2>
              <div>
                <button
                  type="button"
                  disabled={input.items.length >= 30}
                  onClick={addProduct}
                >
                  <Plus size={15} />
                  Ghép mẫu
                </button>
                <button
                  type="button"
                  aria-expanded={expanded}
                  aria-controls="quick-details"
                  onClick={() => setExpanded(!expanded)}
                >
                  {expanded ? "Thu gọn" : "Tùy chỉnh"}
                  <ChevronDown size={15} />
                </button>
              </div>
            </header>
            <div className="qp-body">
              <div className="qp-photos">
                {input.printImages.map((v, n) => (
                  <div className="qp-thumb" key={v.id}>
                    {files[v.id] ? (
                      <QuickPreview file={files[v.id]} />
                    ) : v.imageRegistryId ? (
                      <PrivateImage id={v.imageRegistryId} alt={v.label} />
                    ) : (
                      <span>{v.label}</span>
                    )}
                    <button
                      type="button"
                      aria-label={"Bỏ ảnh " + (n + 1)}
                      onClick={() => removeImage(v.id)}
                    >
                      <X size={14} />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  className="qp-picker"
                  disabled={input.printImages.length >= 30}
                  onClick={chooseImages}
                >
                  <ClipboardPlus size={23} />
                  <strong>{quickImage ? "Thêm ảnh" : "Chọn ảnh"}</strong>
                  <span>hoặc dán Ctrl + V</span>
                </button>
              </div>
              <div className="qp-fields">
                <label className="sr-only" htmlFor="prod-instruction">
                  Hướng dẫn gốc / nhập nhanh
                </label>
                <textarea
                  id="prod-instruction"
                  className="qp-text"
                  rows={1}
                  maxLength={5000}
                  value={input.instructionRaw}
                  placeholder="VD: Duplex 250 25×48 2600 tờ @Thợ in #SAPO-9821 #banhmi"
                  onChange={(e) => field("instructionRaw", e.target.value)}
                  onKeyDown={(e) => {
                    if (
                      e.key === "Enter" &&
                      !e.shiftKey &&
                      !e.nativeEvent.isComposing
                    ) {
                      e.preventDefault();
                      if (!e.repeat && input.instructionRaw.trim())
                        e.currentTarget.form?.requestSubmit();
                    }
                  }}
                />
                <div className="qp-line qp-finish">
                  <label htmlFor="prod-finishing">
                    <Scissors size={16} />
                    Gia công
                  </label>
                  <input
                    id="prod-finishing"
                    aria-label="Ghi chú bàn giao gia công"
                    maxLength={1000}
                    value={input.finishingNote}
                    onChange={(e) => field("finishingNote", e.target.value)}
                    placeholder="Ghi chú bàn giao gia công…"
                  />
                  {["Bế miệng", "Riêng mỗi thùng"].map((t) => (
                    <button
                      type="button"
                      key={t}
                      onClick={() => {
                        if (!input.finishingNote.includes(t))
                          field(
                            "finishingNote",
                            [input.finishingNote, t]
                              .filter(Boolean)
                              .join(", ")
                              .slice(0, 1000),
                          );
                      }}
                    >
                      + {t}
                    </button>
                  ))}
                </div>
                <div className="qp-line qp-tags">
                  <label htmlFor="prod-reference">
                    <Tags size={16} />
                    Mã Sapo
                  </label>
                  <input
                    id="prod-reference"
                    aria-label="Mã tham chiếu"
                    maxLength={120}
                    value={input.reference}
                    onChange={(e) => field("reference", e.target.value)}
                    placeholder="Mã đơn"
                  />
                  <input
                    id="prod-tags"
                    aria-label="Nhãn (cách nhau bằng dấu phẩy)"
                    maxLength={600}
                    value={tagsText}
                    onChange={(e) => {
                      setNotice("");
                      setCustomTags(e.target.value);
                    }}
                    placeholder="Nhãn, cách nhau bằng dấu phẩy"
                  />
                </div>
                <div className="qp-summary" role="status">
                  <span>Đã nhận diện</span>
                  {chips.map((chip, n) =>
                    chip ? (
                      <button
                        type="button"
                        key={n}
                        data-chip={n}
                        onClick={() => {
                          setExpanded(true);
                          requestAnimationFrame(() =>
                            document
                              .getElementById(
                                [
                                  "prod-sheets",
                                  "prod-paperType",
                                  "prod-paperWidth",
                                  "prod-color",
                                  "prod-printer",
                                  "prod-plate",
                                  "item-name-0",
                                  "prod-urgent-reason",
                                ][n],
                              )
                              ?.focus(),
                          );
                        }}
                      >
                        {chip}
                      </button>
                    ) : null,
                  )}
                </div>
              </div>
            </div>
            <div className="qp-footer">
              <small>Enter lưu nháp · Shift + Enter xuống dòng</small>
              <div className="qp-actions">
                <Button
                  type="submit"
                  variant="outline"
                  disabled={
                    save.isPending ||
                    access.data?.permissions.canCreateProductionOrder !== true
                  }
                >
                  <Save /> Lưu nháp
                </Button>
                <Button
                  type="button"
                  className="qp-send"
                  disabled={
                    save.isPending ||
                    access.data?.permissions.canCreateProductionOrder !==
                      true ||
                    access.data?.permissions.canDispatchOrder !== true
                  }
                  onClick={() => {
                    if (
                      !input.printerId ||
                      !input.totalSheets ||
                      !input.instructionRaw.trim()
                    ) {
                      setNotice(
                        "Cần hướng dẫn, số tờ và thợ in trước khi gửi.",
                      );
                      setExpanded(true);
                      return;
                    }
                    save.mutate(true);
                  }}
                >
                  <Send /> Lưu và gửi thợ in
                </Button>
                {saved && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => onSaved(saved)}
                  >
                    Xem nháp đã lưu
                  </Button>
                )}
              </div>
            </div>
          </section>
          {users.error && <Message>{users.error.message}</Message>}
          {save.error && <Message>{save.error.message}</Message>}
          {notice && <p role="status">{notice}</p>}
          <div id="quick-details" hidden={!expanded}>
            <section className="surface production-form form-stack">
              <header className="qp-detail-head">
                <h2>
                  <Settings2 />
                  Thông số in và phân công
                </h2>
                <div className="qp-tools">
                  <label className="flex gap-2">
                    <input
                      type="checkbox"
                      checked={input.isUrgent}
                      onChange={(e) => field("isUrgent", e.target.checked)}
                    />
                    Lệnh khẩn
                  </label>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={input.items.length >= 30}
                    onClick={addProduct}
                  >
                    <Package size={15} /> Thêm sản phẩm
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={input.printImages.length >= 30}
                    onClick={() =>
                      field("printImages", [
                        ...input.printImages,
                        {
                          id: crypto.randomUUID(),
                          label: "Bình bài " + (input.printImages.length + 1),
                          note: "",
                          sheetCount: 0,
                        },
                      ])
                    }
                  >
                    <Layers size={15} /> Thêm bình bài
                  </Button>
                </div>
              </header>
              <div className="qp-specs">
                <FormField id="prod-title" label="Tên lệnh">
                  <Input
                    id="prod-title"
                    required
                    maxLength={150}
                    value={input.title}
                    onChange={(e) => field("title", e.target.value)}
                  />
                </FormField>
                <FormField id="prod-sheets" label="Tổng tờ in">
                  <Input
                    id="prod-sheets"
                    type="number"
                    min={0}
                    max={1000000000}
                    value={input.totalSheets}
                    onChange={(e) =>
                      field("totalSheets", Number(e.target.value))
                    }
                  />
                </FormField>

                <FormField
                  id="prod-paperType"
                  label="Loại giấy"
                  maxLength={100}
                  value={input.paperType}
                  onChange={(e) => field("paperType", e.target.value)}
                />
                <FormField
                  id="prod-paperGsm"
                  label="Định lượng"
                  maxLength={60}
                  value={input.paperGsm}
                  onChange={(e) => field("paperGsm", e.target.value)}
                />
                <div className="form-field">
                  <label htmlFor="prod-paperWidth">Khổ giấy (cm)</label>
                  <div className="qp-size">
                    <Input
                      id="prod-paperWidth"
                      aria-label="Khổ rộng"
                      placeholder="Rộng"
                      maxLength={60}
                      value={input.paperWidth}
                      onChange={(e) => field("paperWidth", e.target.value)}
                    />
                    <span aria-hidden="true">×</span>
                    <Input
                      id="prod-paperHeight"
                      aria-label="Khổ dài"
                      placeholder="Dài"
                      maxLength={60}
                      value={input.paperHeight}
                      onChange={(e) => field("paperHeight", e.target.value)}
                    />
                  </div>
                </div>
                <FormField
                  id="prod-color"
                  label="Màu in"
                  maxLength={100}
                  value={input.color}
                  onChange={(e) => field("color", e.target.value)}
                />
              </div>
              <div className="qp-assignment">
                <FormField id="prod-printer" label="Thợ in">
                  <select
                    id="prod-printer"
                    value={input.printerId ?? ""}
                    onChange={(e) => field("printerId", e.target.value || null)}
                  >
                    <option value="">Chọn thợ in</option>
                    {users.data?.items
                      .filter((u) => u.role === "PRINTER")
                      .map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name}
                        </option>
                      ))}
                  </select>
                </FormField>
                <FormField
                  id="prod-machine"
                  label="Máy in"
                  maxLength={100}
                  value={input.machine}
                  onChange={(e) => field("machine", e.target.value)}
                />
                <FormField id="prod-plate" label="Loại kẽm">
                  <select
                    id="prod-plate"
                    value={input.plateType}
                    onChange={(e) =>
                      field(
                        "plateType",
                        e.target.value as ProductionInput["plateType"],
                      )
                    }
                  >
                    <option value="NEW">Kẽm mới</option>
                    <option value="OLD">Kẽm cũ</option>
                    <option value="NONE">Không cần kẽm</option>
                    <option value="UNKNOWN">Chưa rõ</option>
                  </select>
                </FormField>
                <FormField id="prod-plate-note" label="Thông tin kẽm">
                  <Input
                    id="prod-plate-note"
                    maxLength={500}
                    value={input.plateNote}
                    onChange={(e) => field("plateNote", e.target.value)}
                  />
                </FormField>
                <FormField id="prod-kind" label="Loại lượt in">
                  <select
                    id="prod-kind"
                    value={input.runKind}
                    onChange={(e) => {
                      field(
                        "runKind",
                        e.target.value as ProductionInput["runKind"],
                      );
                      if (e.target.value === "NORMAL")
                        field("sourceOrderId", null);
                    }}
                  >
                    <option value="NORMAL">Lượt in mới</option>
                    <option value="SUPPLEMENTAL">In bổ sung</option>
                    <option value="REPRINT">In lại thay thế</option>
                  </select>
                </FormField>
                <FormField id="prod-note" label="Ghi chú lệnh">
                  <textarea
                    id="prod-note"
                    rows={1}
                    maxLength={1000}
                    value={input.note}
                    onChange={(e) => field("note", e.target.value)}
                  />
                </FormField>
              </div>
              {(input.isUrgent || input.runKind !== "NORMAL") && (
                <div className="qp-conditions">
                  {input.runKind !== "NORMAL" && (
                    <>
                      <FormField id="prod-source" label="Lệnh gốc">
                        <select
                          id="prod-source"
                          required
                          value={input.sourceOrderId ?? ""}
                          onChange={(e) =>
                            field("sourceOrderId", e.target.value || null)
                          }
                        >
                          <option value="">Chọn lệnh gốc</option>
                          {sources.data?.items
                            .filter(
                              (o) =>
                                o.status !== "DRAFT" &&
                                o.status !== "CANCELLED",
                            )
                            .map((o) => (
                              <option key={o.id} value={o.id}>
                                {o.code} · {o.title}
                              </option>
                            ))}
                        </select>
                      </FormField>
                      <FormField
                        id="prod-run-reason"
                        label="Lý do in lại / bổ sung"
                      >
                        <Input
                          id="prod-run-reason"
                          required
                          maxLength={500}
                          value={input.runReason}
                          onChange={(e) => field("runReason", e.target.value)}
                        />
                      </FormField>
                    </>
                  )}
                  {input.isUrgent && (
                    <FormField id="prod-urgent-reason" label="Lý do ưu tiên">
                      <Input
                        id="prod-urgent-reason"
                        maxLength={500}
                        value={input.urgentReason}
                        onChange={(e) => field("urgentReason", e.target.value)}
                      />
                    </FormField>
                  )}
                </div>
              )}
              {input.items.length > 0 && (
                <>
                  <p className="production-hint">
                    Số lượng sản phẩm tính theo túi. Liên kết truy xuất 0 túi
                    không tính vào sản lượng. Khi in lại, tạo từ lệnh gốc để giữ
                    phân bổ.
                  </p>
                  {input.items.map((item, index) => (
                    <fieldset
                      className="production-item form-stack"
                      key={item.id}
                    >
                      <legend>Sản phẩm {index + 1}</legend>
                      <div className="form-grid">
                        <FormField
                          id={"item-name-" + index}
                          label="Tên sản phẩm"
                        >
                          <Input
                            id={"item-name-" + index}
                            required
                            maxLength={150}
                            value={item.productName}
                            onChange={(e) =>
                              updateItem(index, { productName: e.target.value })
                            }
                          />
                        </FormField>
                        <FormField
                          id={"item-quantity-" + index}
                          label="Số lượng sản phẩm (túi)"
                        >
                          <Input
                            id={"item-quantity-" + index}
                            type="number"
                            min={0}
                            max={1000000000}
                            value={item.quantity}
                            onChange={(e) =>
                              updateItem(index, {
                                quantity: Number(e.target.value),
                              })
                            }
                          />
                        </FormField>
                        <FormField
                          id={"item-source-" + index}
                          label="Lấy sản phẩm bán hàng"
                        >
                          <select
                            id={"item-source-" + index}
                            value=""
                            onChange={(e) =>
                              selectSource(index, e.target.value)
                            }
                          >
                            <option value="">
                              Chọn để thay liên kết dòng này
                            </option>
                            {queue.data?.items
                              .filter((i) => i.remainingQuantity > 0)
                              .map((i) => (
                                <option key={i.id} value={i.id}>
                                  {i.salesCode} · {i.productName} ·{" "}
                                  {i.remainingQuantity} túi
                                </option>
                              ))}
                          </select>
                        </FormField>
                        <FormField
                          id={"item-note-" + index}
                          label="Ghi chú sản phẩm"
                        >
                          <Input
                            id={"item-note-" + index}
                            maxLength={1000}
                            value={item.note}
                            onChange={(e) =>
                              updateItem(index, { note: e.target.value })
                            }
                          />
                        </FormField>
                      </div>
                      {item.allocations.map((a, ai) => (
                        <div className="production-allocation" key={a.id}>
                          <span>
                            {draft?.allocations.find((v) => v.id === a.id)
                              ?.salesCode ??
                              queue.data?.items.find(
                                (i) => i.id === a.salesItemId,
                              )?.salesCode ??
                              "Sản phẩm nguồn"}{" "}
                            ·{" "}
                            {a.kind === "REPRINT"
                              ? "In lại thay thế"
                              : a.kind === "TRACE"
                                ? "Chỉ truy xuất"
                                : "Phân bổ sản lượng"}
                          </span>
                          <Input
                            aria-label={`Phân bổ túi ${index + 1}.${ai + 1}`}
                            type="number"
                            min={a.kind === "TRACE" ? 0 : 1}
                            max={1000000000}
                            disabled={a.kind === "TRACE"}
                            value={a.quantity}
                            onChange={(e) =>
                              updateItem(index, {
                                allocations: item.allocations.map((v, n) =>
                                  n === ai
                                    ? { ...v, quantity: Number(e.target.value) }
                                    : v,
                                ),
                              })
                            }
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            onClick={() =>
                              updateItem(index, {
                                allocations: item.allocations.filter(
                                  (v) => v.id !== a.id,
                                ),
                              })
                            }
                          >
                            Bỏ liên kết
                          </Button>
                        </div>
                      ))}
                      <div className="qp-item-actions">
                        {" "}
                        <label className="flex gap-2">
                          <input
                            type="checkbox"
                            checked={item.requiresFinishing}
                            onChange={(e) =>
                              updateItem(index, {
                                requiresFinishing: e.target.checked,
                              })
                            }
                          />
                          Yêu cầu gia công (sản phẩm bán hàng giữ cờ đã chốt)
                        </label>
                        <select
                          aria-label={"Ghép thêm sản phẩm " + (index + 1)}
                          value=""
                          onChange={(e) => {
                            const s = queue.data?.items.find(
                              (i) => i.id === e.target.value,
                            );
                            if (s)
                              updateItem(index, {
                                quantity: item.quantity + s.remainingQuantity,
                                allocations: [
                                  ...item.allocations,
                                  {
                                    id: crypto.randomUUID(),
                                    salesItemId: s.id,
                                    quantity: s.remainingQuantity,
                                    kind: "OUTPUT",
                                    sourceAllocationId: null,
                                  },
                                ],
                              });
                          }}
                        >
                          <option value="">Ghép thêm nguồn sản phẩm</option>
                          {queue.data?.items
                            .filter(
                              (i) =>
                                i.remainingQuantity > 0 &&
                                !item.allocations.some(
                                  (a) => a.salesItemId === i.id,
                                ),
                            )
                            .map((i) => (
                              <option key={i.id} value={i.id}>
                                {i.salesCode} · {i.productName}
                              </option>
                            ))}
                        </select>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() =>
                            field(
                              "items",
                              input.items.filter((i) => i.id !== item.id),
                            )
                          }
                        >
                          Bỏ sản phẩm
                        </Button>
                      </div>
                    </fieldset>
                  ))}
                </>
              )}
              {input.printImages.length > 0 && (
                <>
                  <h2>
                    <Layers />
                    Bình bài · số tờ in
                  </h2>
                  {input.printImages.map((i, index) => (
                    <div key={i.id} className="production-allocation qp-layout">
                      <Input
                        aria-label={"Tên bình bài " + (index + 1)}
                        maxLength={150}
                        value={i.label}
                        onChange={(e) =>
                          field(
                            "printImages",
                            input.printImages.map((v) =>
                              v.id === i.id
                                ? { ...v, label: e.target.value }
                                : v,
                            ),
                          )
                        }
                      />
                      <Input
                        aria-label={"Tờ bình bài " + (index + 1)}
                        type="number"
                        min={0}
                        max={1000000000}
                        value={i.sheetCount}
                        onChange={(e) =>
                          field(
                            "printImages",
                            input.printImages.map((v) =>
                              v.id === i.id
                                ? { ...v, sheetCount: Number(e.target.value) }
                                : v,
                            ),
                          )
                        }
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => removeImage(i.id)}
                      >
                        Bỏ bình bài
                      </Button>
                      <ImageAttachment
                        uploadRef={(handle) => {
                          if (handle) attachments.current.set(i.id, handle);
                          else attachments.current.delete(i.id);
                        }}
                        initialFile={files[i.id]}
                        onFileChange={(file) =>
                          setFiles((prev) => {
                            const next = { ...prev };
                            if (file) next[i.id] = file;
                            else delete next[i.id];
                            return next;
                          })
                        }
                        targetType="PRODUCTION"
                        targetId={id}
                        slot={i.id}
                        value={i.imageRegistryId}
                        onChange={(imageRegistryId) => {
                          setNotice("");
                          setInput((current) => ({
                            ...current,
                            printImages: current.printImages.map((v) =>
                              v.id === i.id ? { ...v, imageRegistryId } : v,
                            ),
                          }));
                        }}
                      />
                    </div>
                  ))}
                </>
              )}
            </section>
          </div>
        </fieldset>
      </form>
    </>
  );
}
