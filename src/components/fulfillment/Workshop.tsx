import { useRef, useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import type {
  FinishingEntry,
  ProductProgress,
  OrderProgress,
} from "../../../shared/fulfillment";
import type {
  ProductionDetail,
  ProductionInput,
} from "../../../shared/production";
import type { Page } from "../../../shared/contracts";
import { useAuth } from "../../context/AuthContext";
import { canEditSales } from "../../../shared/business";
import { useAccess } from "../../services/access";
import { api } from "../../services/api";
import {
  type ImageHandle,
  ImageAttachment,
  PrivateImage,
} from "../private/ImageAttachment";
import { Button } from "../ui/button";
import { Message } from "../common";
import {
  CommandForm,
  NumberField,
  NoteField,
  withNote,
  type Command,
} from "./common";
import { localNumber, endpoint } from "../business/common";
import { seedFromRun } from "../production/QuickComposer";

function Action({ command }: { command: Command }) {
  const [open, set] = useState(false);
  return open ? (
    <CommandForm
      command={command}
      onClose={() => set(false)}
      onSuccess={() => set(false)}
    />
  ) : (
    <Button variant="outline" size="sm" type="button" onClick={() => set(true)}>
      {command.label}
    </Button>
  );
}
function Lot({ id }: { id: string }) {
  const q = useQuery({
    queryKey: ["fulfillment", "free", id],
    queryFn: () =>
      api<{ id: string; code: string; available: number; note: string }[]>(
        "/free-lots/" + id,
      ),
  });
  return (
    <label>
      Lô tồn tự do cùng tên sản phẩm
      <select name="lot" required>
        <option value="">
          {q.isPending
            ? "Đang tải…"
            : q.data?.length
              ? "Chọn lô và kiểm tra quy cách"
              : "Chưa có lô phù hợp"}
        </option>
        {q.data?.map((l) => (
          <option value={l.id} key={l.id}>
            {l.code} · {l.available} túi · {l.note}
          </option>
        ))}
      </select>
      {q.error?.message}
    </label>
  );
}
export function LineAction({
  item,
  order,
  sale = false,
}: {
  item: ProductProgress;
  order: OrderProgress;
  sale?: boolean;
}) {
  const { user } = useAuth();
  if (
    order.dispatchStatus ||
    ["DRAFT", "CANCELLED", "COMPLETED", "DELIVERED", "SHIPPING"].includes(
      order.status,
    )
  )
    return null;
  const stock = item.supply === "STOCK";
  const source = (
    {
      CUSTOMER: "Khách giao",
      INTERNAL: "Xưởng tự làm",
      EXTERNAL: "Nhập ngoài",
      STOCK: "Tồn có sẵn",
    } as Record<string, string>
  )[item.supply];
  const max = sale ? 1000000000 - item.ordered : item.intakeRemaining;
  return (
    <div className="workshop-tools">
      {!item.requiresProduction && (
        <p>
          {source} · {item.requiresFinishing ? "Cần gia công" : "Thành phẩm"} ·
          Còn nhận {localNumber(item.intakeRemaining)} túi
        </p>
      )}
      {max > 0 &&
        (sale
          ? canEditSales(user!.role)
          : user?.role === "WAREHOUSE" && !item.requiresProduction) && (
          <Action
            key={order.version}
            command={{
              path: "workshop/" + item.id,
              action: sale ? "increase-demand" : "intake",
              version: order.version,
              label: sale
                ? "Khách đặt thêm"
                : stock
                  ? "Giữ hàng từ kho"
                  : item.requiresFinishing
                    ? "Nhận để gia công"
                    : "Xác nhận nhập kho",
              fields: (
                <>
                  {!sale && stock && <Lot id={item.id} />}
                  <NumberField
                    name="quantity"
                    label={
                      sale
                        ? "Số túi đặt thêm"
                        : item.requiresFinishing
                          ? "Số túi thực nhận"
                          : "Số túi đã kiểm tra đạt"
                    }
                    min={1}
                    max={max}
                    value={sale ? 1 : max}
                  />
                  <NoteField
                    required
                    label={
                      sale
                        ? "Căn cứ thay đổi số lượng"
                        : "Nguồn hàng, chứng từ và quy cách"
                    }
                  />
                </>
              ),
              data: (f) => ({
                ...withNote(f),
                quantity: Number(f.get("quantity")),
                ...(sale ? {} : { lotId: f.get("lot") || null }),
              }),
            }}
          />
        )}
    </div>
  );
}
function Evidence({
  id,
  attachment,
}: {
  id: string;
  attachment: React.Ref<ImageHandle>;
}) {
  const [value, set] = useState<string | null>(null);
  return (
    <>
      <ImageAttachment
        uploadRef={attachment}
        targetType="REPRINT"
        targetId={id}
        slot="defect"
        value={value}
        onChange={set}
      />
    </>
  );
}
export function Defects({
  entry,
  remaining = 0,
}: {
  entry: FinishingEntry;
  remaining?: number;
}) {
  const { user } = useAuth();
  const attachment = useRef<ImageHandle>(null);
  if (!entry.salesCode || entry.accepted === null) return null;
  const options = [
    {
      action: "quarantine",
      label: "Cách ly hàng lỗi",
      max: user?.role === "WAREHOUSE" ? remaining : 0,
    },
    {
      action: "request-reprint",
      label: "Yêu cầu in bù",
      max:
        user && ["WAREHOUSE", "FINISHER"].includes(user.role)
          ? entry.requestable
          : 0,
    },
  ];
  return (
    <div className="workshop-tools">
      {entry.quarantined > 0 && <p>Đã cách ly {entry.quarantined} túi</p>}
      {options.map(
        ({ action, label, max }) =>
          max > 0 && (
            <Action
              key={action + entry.version}
              command={{
                path: "workshop/" + entry.id,
                action,
                version: entry.version,
                label,
                fields: (
                  <>
                    <NumberField
                      name="qty"
                      label="Số túi"
                      value={max}
                      min={1}
                      max={max}
                    />
                    <NoteField required label="Lý do" />
                    {action === "request-reprint" ? (
                      <Evidence id={entry.id} attachment={attachment} />
                    ) : (
                      <p>Số túi này sẽ được trừ khỏi tồn khả dụng.</p>
                    )}
                  </>
                ),
                data: async (f) => ({
                  ...withNote(f),
                  quantity: Number(f.get("qty")),
                  ...(action === "request-reprint"
                    ? { imageId: (await attachment.current?.resolve()) ?? null }
                    : {}),
                }),
              }}
            />
          ),
      )}
    </div>
  );
}
type Ticket = {
  id: string;
  rootId: string;
  orderId: string;
  code: string;
  version: number;
  quantity: number;
  productName: string;
  reason: string;
  requester: string;
  reviewer: string;
  decisionNote: string;
  imageId: string | null;
  status: string;
  runCode: string;
  actual: number | null;
  spoilage: number;
  accepted: number | null;
  cost: string | null;
  material: string;
};
const states: Record<string, string> = {
  PENDING: "Chờ duyệt",
  APPROVED: "Đã duyệt",
  DECLINED: "Từ chối",
  RUNNING: "Đã phát lệnh",
  INSPECTED: "Đã nghiệm thu",
};
export function Reprints({
  create,
}: {
  create: (seed: ProductionInput) => void;
}) {
  const { user } = useAuth();
  const access = useAccess();
  const manager = ["MANAGER", "ADMIN"].includes(user!.role);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const list = useQuery({
    queryKey: ["fulfillment", "reprints", page, status],
    queryFn: () =>
      api<Page<Ticket>>(endpoint("reprints", { page, pageSize: 8, status })),
  });
  const prepare = useMutation({
    mutationFn: async (t: Ticket) => {
      const detail = await api<ProductionDetail>(
        "/production-orders/" + t.orderId,
      );
      const seed = seedFromRun(detail, "REPRINT");
      seed.items = seed.items.flatMap((item) =>
        item.allocations
          .filter((a) => a.sourceAllocationId === t.rootId)
          .map((a) => ({
            ...item,
            quantity: t.quantity,
            allocations: [{ ...a, quantity: t.quantity }],
          })),
      );
      if (seed.items.length !== 1) throw Error("Không tìm thấy phân bổ gốc.");
      seed.runReason = t.reason.slice(0, 500);
      seed.totalSheets = 0;
      seed.printImages = [];
      return seed;
    },
    onSuccess: create,
  });
  if (!list.data?.total && !status && page === 1 && !list.error) return null;
  return (
    <details className="surface reprint-board">
      <summary>Yêu cầu in bù · {list.data?.total ?? 0}</summary>
      <select
        aria-label="Lọc in bù"
        value={status}
        onChange={(e) => {
          setStatus(e.target.value);
          setPage(1);
        }}
      >
        <option value="">Tất cả trạng thái</option>
        {Object.entries(states).map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
      {(list.error || prepare.error) && (
        <Message>{list.error?.message || prepare.error?.message}</Message>
      )}
      {list.data?.items.map((t) => {
        const path = "workshop/" + t.id;
        return (
          <article key={t.id + t.version}>
            <strong>
              {t.productName} · {localNumber(t.quantity)} túi
            </strong>{" "}
            <span className="status-badge">{states[t.status]}</span>
            <p>
              <a className="fulfillment-link" href={"#production/" + t.orderId}>
                {t.code}
              </a>{" "}
              · {t.requester} · {t.reason}
            </p>
            {t.imageId && <PrivateImage id={t.imageId} alt="Ảnh lỗi" />}
            {t.reviewer && (
              <p>
                {t.reviewer} · {t.decisionNote}
              </p>
            )}
            {t.runCode && (
              <p>
                {t.runCode}{" "}
                {t.actual !== null &&
                  " · Thực in " +
                    t.actual +
                    " tờ · Hao " +
                    t.spoilage +
                    " tờ"}{" "}
                {t.accepted !== null &&
                  " · Đạt " + t.accepted + "/" + t.quantity + " túi"}
              </p>
            )}
            {t.cost !== null && (
              <p>
                {localNumber(Number(t.cost))} đ · {t.material}
              </p>
            )}
            {manager &&
              t.status === "PENDING" &&
              [true, false].map((approve) => (
                <Action
                  key={String(approve)}
                  command={{
                    path,
                    action: "review-reprint",
                    version: t.version,
                    label: approve ? "Duyệt in bù" : "Từ chối",
                    fields: <NoteField required label="Ý kiến quản lý" />,
                    data: (f) => ({ ...withNote(f), approve }),
                  }}
                />
              ))}
            {t.status === "APPROVED" &&
              access.data?.permissions.canCreateProductionOrder && (
                <Button
                  disabled={prepare.isPending}
                  onClick={() => prepare.mutate(t)}
                >
                  Tạo lệnh in bù
                </Button>
              )}
            {manager && t.runCode && (
              <Action
                command={{
                  path,
                  action: "cost-reprint",
                  version: t.version,
                  label: "Ghi chi phí in bù",
                  fields: (
                    <>
                      <NumberField
                        name="cost"
                        label="Tổng chi phí (đồng)"
                        max={1e12}
                        value={Number(t.cost)}
                      />
                      <NoteField required label="Vật tư, số lượng và ghi chú" />
                    </>
                  ),
                  data: (f) => ({
                    ...withNote(f),
                    cost: Number(f.get("cost")),
                  }),
                }}
              />
            )}
          </article>
        );
      })}
      {page > 1 && (
        <Button onClick={() => setPage(page - 1)}>Trang trước</Button>
      )}{" "}
      {(list.data?.total ?? 0) > page * 8 && (
        <Button onClick={() => setPage(page + 1)}>Trang tiếp</Button>
      )}
    </details>
  );
}
