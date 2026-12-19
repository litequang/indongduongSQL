import { randomUUID } from "node:crypto";
import type { PoolConnection, Pool } from "mysql2/promise";
import type { User } from "../../shared/contracts";
import { canEditSales } from "../../shared/business";
import type { FulfillmentInput } from "../../shared/fulfillment";
import { allowed, fresh } from "../middleware/http";
import { rows } from "../database/pool";
import {
  missing,
  conflict,
  businessPage,
  searchPattern,
} from "../repositories/business";
import { canSeeTask, handoff, validHandoff } from "../repositories/fulfillment";
import { validateImageLink } from "../storage/registry";
import { requireFeature, requireCapability } from "./access";
import { orderProgress, reconcileOrder } from "./sales-progress";
import { acceptOutput } from "./finishing-workflow";

export const workshopActions = [
  "intake",
  "increase-demand",
  "request-reprint",
  "quarantine",
  "review-reprint",
  "cost-reprint",
] as const;
export type WorkshopInput = Extract<
  FulfillmentInput,
  { action: (typeof workshopActions)[number] }
>;
const closed = ["DRAFT", "CANCELLED", "COMPLETED", "DELIVERED", "SHIPPING"];
async function openOrder(db: PoolConnection, id: string) {
  const order = await orderProgress(db, id);
  if (closed.includes(order.status) || order.dispatchStatus)
    throw conflict(
      "ORDER_CLOSED",
      "Đơn chưa xác nhận, đã xuất kho hoặc đã đóng.",
    );
  return order;
}
export async function actWorkshop(
  db: PoolConnection,
  id: string,
  input: WorkshopInput,
  actor: User,
) {
  if (input.action === "intake" || input.action === "increase-demand") {
    allowed(
      input.action === "intake"
        ? actor.role === "WAREHOUSE"
        : canEditSales(actor.role),
    );
    await requireFeature(
      db,
      input.action === "intake" ? "warehouseDispatch" : "salesOrder",
    );
    const [line] = await rows(
      db,
      "SELECT * FROM sales_order_items WHERE id=? AND deleted_at IS NULL AND status<>'CANCELLED' FOR UPDATE",
      [id],
    );
    if (!line) throw missing();
    const order = await openOrder(db, line.order_id);
    fresh(order.version, input.version);
    const product = order.products.find((p) => p.id === id);
    if (!product) throw missing();
    if (input.action === "increase-demand") {
      if (line.quantity + input.quantity > 1_000_000_000)
        throw conflict("INVALID_QUANTITY", "Số lượng mới quá lớn.");
      await db.execute(
        "UPDATE sales_order_items SET quantity=quantity+?,updated_at=CURRENT_TIMESTAMP(3) WHERE id=?",
        [input.quantity, id],
      );
      await reconcileOrder(db, line.order_id, actor, "Khách đặt thêm");
      return { id, version: input.version + 1 };
    }
    if (line.requires_production || input.quantity > product.intakeRemaining)
      throw conflict(
        "INTAKE_EXCEEDED",
        "Kiểm tra quy trình, số đã nhận và số còn thiếu.",
      );
    const stock = line.supply === "STOCK";
    if (stock !== !!input.lotId || (stock && line.requires_finishing))
      throw conflict("INVALID_LOT", "Cần chọn đúng lô thành phẩm có sẵn.");
    if (input.lotId) {
      const [lot] = await rows(
        db,
        `SELECT g.* FROM finished_goods g JOIN production_finishing_handoffs h ON h.id=g.id JOIN production_items i ON i.id=h.production_item_id WHERE g.id=? AND g.sales_item_id IS NULL AND h.superseded_at IS NULL AND i.product_name=? FOR UPDATE`,
        [input.lotId, line.product_name],
      );
      if (!lot || lot.remaining_quantity < input.quantity)
        throw conflict(
          "INVALID_LOT",
          "Lô không đúng tên sản phẩm hoặc không còn đủ tồn tự do.",
        );
      await db.execute(
        "UPDATE finished_goods SET remaining_quantity=remaining_quantity-?,version=version+1 WHERE id=?",
        [input.quantity, lot.id],
      );
      await db.execute(
        "INSERT INTO inventory_movements(good_id,kind,quantity,available_delta,actor_id,actor_name) VALUES(?,'RESERVED',?,?,?,?)",
        [lot.id, input.quantity, -input.quantity, actor.id, actor.name],
      );
    }
    const receipt = randomUUID();
    await db.execute(
      `INSERT INTO production_finishing_handoffs(id,direct_item_id,quantity,requires_finishing,replacement,source_note,received_by,source_lot_id)
      VALUES(?,?,?,?,0,?,?,?)`,
      [
        receipt,
        id,
        input.quantity,
        line.requires_finishing,
        input.note,
        actor.id,
        input.lotId,
      ],
    );
    const status = line.requires_finishing ? "READY" : "COMPLETED";
    await db.execute(
      "INSERT INTO finishing_tasks(id,status,urgent) VALUES(?,?,?)",
      [receipt, status, line.is_urgent],
    );
    await db.execute(
      "INSERT INTO finishing_task_history(task_id,version,action,status,note,actor_id,actor_name) VALUES(?,1,'intake',?,?,?,?)",
      [receipt, status, input.note, actor.id, actor.name],
    );
    if (!line.requires_finishing)
      await acceptOutput(
        db,
        await handoff(db, receipt),
        {
          action: "accept",
          version: 1,
          requestId: input.requestId,
          note: input.note,
          accepted: input.quantity,
          rejected: 0,
          short: 0,
        },
        actor,
      );
    await reconcileOrder(
      db,
      line.order_id,
      actor,
      "Tiếp nhận sản phẩm không qua in",
    );
    return { id: receipt, version: 1 };
  }
  if (input.action === "request-reprint" || input.action === "quarantine") {
    const r = await handoff(db, id);
    const warehouse = actor.role === "WAREHOUSE";
    allowed(
      warehouse ||
        (input.action === "request-reprint" &&
          actor.role === "FINISHER" &&
          canSeeTask(r, actor)),
    );
    if (warehouse) await requireFeature(db, "warehouseDispatch");
    else await requireCapability(db, actor, "canManageFinishing");
    fresh(r.task_version, input.version);
    if (!validHandoff(r) || !r.accepted_at || !r.sales_id)
      throw conflict(
        "INSPECTION_REQUIRED",
        "Cần nghiệm thu sản phẩm của đơn bán trước.",
      );
    await openOrder(db, r.sales_id);
    if (input.action === "quarantine") {
      const [g] = await rows(
        db,
        "SELECT * FROM finished_goods WHERE id=? FOR UPDATE",
        [id],
      );
      if (!g || input.quantity > g.remaining_quantity)
        throw conflict("INSUFFICIENT_STOCK", "Không đủ tồn để cách ly.");
      await db.execute(
        "UPDATE finished_goods SET quarantined=quarantined+?,remaining_quantity=remaining_quantity-?,version=version+1 WHERE id=?",
        [input.quantity, input.quantity, id],
      );
      await db.execute(
        "INSERT INTO inventory_movements(good_id,kind,quantity,available_delta,actor_id,actor_name) VALUES(?,'QUARANTINED',?,?,?,?)",
        [id, input.quantity, -input.quantity, actor.id, actor.name],
      );
      await db.execute(
        "UPDATE finishing_tasks SET version=version+1 WHERE id=?",
        [id],
      );
      await db.execute(
        "INSERT INTO finishing_task_history(task_id,version,action,status,note,actor_id,actor_name) VALUES(?,?,'quarantine',?,?,?,?)",
        [
          id,
          input.version + 1,
          r.task_status,
          input.note,
          actor.id,
          actor.name,
        ],
      );
      await reconcileOrder(db, r.sales_id, actor, "Cách ly thành phẩm lỗi");
      return { id, version: input.version + 1 };
    }
    if (
      !r.allocation_id ||
      input.quantity >
        r.rejected_quantity +
          r.short_quantity +
          Number(r.quarantined) -
          Number(r.requested)
    )
      throw conflict(
        "REPRINT_EXCEEDED",
        "Chỉ được bù phần lỗi, thiếu hoặc đã cách ly chưa lập yêu cầu.",
      );
    const root = r.source_allocation_id ?? r.allocation_id;
    const [open] = await rows(
      db,
      "SELECT id FROM reprint_requests WHERE root_id=? AND open_slot=1",
      [root],
    );
    if (open)
      throw conflict(
        "REPRINT_OPEN",
        "Phân bổ gốc đang có yêu cầu in bù chưa xử lý xong.",
      );
    await validateImageLink(db, input.imageId, "REPRINT", id, actor.id);
    const request = randomUUID();
    await db.execute(
      "INSERT INTO reprint_requests(id,handoff_id,root_id,quantity,reason,requester,image_id) VALUES(?,?,?,?,?,?,?)",
      [request, id, root, input.quantity, input.note, actor.id, input.imageId],
    );
    return { id: request, version: 1 };
  }
  allowed(actor.role === "MANAGER" || actor.role === "ADMIN");
  const [request] = await rows(
    db,
    "SELECT r.*,s.order_id FROM reprint_requests r JOIN production_allocations a ON a.id=r.root_id JOIN sales_order_items s ON s.id=a.sales_item_id WHERE r.id=? FOR UPDATE",
    [id],
  );
  if (!request) throw missing();
  fresh(request.version, input.version);
  if (input.action === "cost-reprint") {
    if (!["RUNNING", "INSPECTED"].includes(request.status))
      throw conflict(
        "INVALID_STATUS",
        "Chỉ ghi chi phí khi đã phát hành lệnh.",
      );
    await db.execute(
      "UPDATE reprint_requests SET cost_vnd=?,material_note=?,version=version+1 WHERE id=?",
      [input.cost, input.note, id],
    );
  } else {
    await openOrder(db, request.order_id);
    if (request.status !== "PENDING")
      throw conflict("INVALID_STATUS", "Yêu cầu đã xử lý.");
    // Existing pre-upgrade runs need explicit approval too. Never auto-accept a legacy lot.
    const [legacy] = input.approve
      ? await rows(
          db,
          `SELECT a.id FROM production_allocations a LEFT JOIN reprint_requests rr ON rr.allocation_id=a.id WHERE a.source_allocation_id=? AND a.state='ACTIVE' AND a.kind='REPRINT' AND a.quantity=? AND rr.id IS NULL ORDER BY a.id LIMIT 1`,
          [request.root_id, request.quantity],
        )
      : [];
    await db.execute(
      "UPDATE reprint_requests SET reviewer=?,decision_note=?,status=?,allocation_id=?,version=version+1 WHERE id=?",
      [
        actor.id,
        input.note,
        input.approve ? (legacy ? "RUNNING" : "APPROVED") : "DECLINED",
        legacy?.id ?? null,
        id,
      ],
    );
  }
  return { id, version: input.version + 1 };
}

export function listReprints(
  pool: Pool,
  q: { page: number; pageSize: number; search: string; status?: string },
  actor: User,
) {
  const where: string[] = [],
    args: string[] = [];
  const manager = ["ADMIN", "MANAGER", "DEVELOPER"].includes(actor.role);
  allowed(
    manager ||
      actor.role === "DESIGNER" ||
      actor.role === "WAREHOUSE" ||
      actor.role === "FINISHER",
  );
  if (actor.role === "FINISHER") {
    where.push("rr.requester=?");
    args.push(actor.id);
  }
  if (q.status) {
    where.push("rr.status=?");
    args.push(q.status);
  }
  if (q.search) {
    where.push(
      "(s.product_name LIKE ? ESCAPE '!' OR p.code LIKE ? ESCAPE '!')",
    );
    args.push(searchPattern(q.search), searchPattern(q.search));
  }
  return businessPage(
    pool,
    q,
    {
      select: `SELECT rr.id,rr.root_id AS rootId,rr.version,rr.quantity,rr.reason,rr.status,rr.image_id AS imageId,rr.decision_note AS decisionNote,
 u.name AS requester,v.name AS reviewer,p.id AS orderId,p.code,s.product_name AS productName,pr.code AS runCode,
 pr.actual_printed_sheets AS actual,pr.spoilage_sheets AS spoilage,ac.accepted_quantity AS accepted,
 ${manager ? "rr.cost_vnd AS cost,rr.material_note AS material" : "NULL AS cost,NULL AS material"}`,
      from: `FROM reprint_requests rr JOIN users u ON u.id=rr.requester LEFT JOIN users v ON v.id=rr.reviewer
 JOIN production_allocations a ON a.id=rr.root_id JOIN sales_order_items s ON s.id=a.sales_item_id
 JOIN production_items i ON i.id=a.production_item_id JOIN production_orders p ON p.id=i.order_id
 LEFT JOIN production_allocations b ON b.id=rr.allocation_id LEFT JOIN production_items bi ON bi.id=b.production_item_id
 LEFT JOIN production_orders pr ON pr.id=bi.order_id LEFT JOIN production_finishing_handoffs h ON h.allocation_id=b.id
 LEFT JOIN finished_goods_acceptances ac ON ac.id=h.id`,
      where,
      args,
      order: "rr.open_slot DESC,rr.created_at DESC,rr.id",
    },
    (_db, list) => list,
  );
}
