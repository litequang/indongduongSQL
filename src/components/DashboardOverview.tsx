import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  ArrowUpRight,
  Plus,
  FileText,
  ChevronRight,
  CalendarDays,
  Zap,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useAccess } from "../services/access";
import {
  canManageUsers,
  type AuditEntry,
  type Page,
} from "../../shared/contracts";
import {
  PRODUCTION_LABELS,
  type ProductionOrder,
  type ProductionStatus,
} from "../../shared/production";
import {
  PrintStatus,
  ProductionOverview,
} from "./production/ProductionOverview";
import { endpoint, localNumber } from "./business/common";
import { PAGE_LABELS, ICONS } from "./navigation";
import { api } from "../services/api";
import { Button } from "./ui/button";
import {
  PageHeader,
  LoadingSkeleton,
  ErrorState,
  ActivityTimeline,
  EmptyState,
} from "./common";
import { WORKSPACE } from "./workspaces";
const ACTION_LABELS: Record<string, string> = {
  SYSTEM_BOOTSTRAPPED: "Thiết lập không gian làm việc",
  LOGIN: "Đăng nhập hệ thống",
  LOGOUT: "Đăng xuất",
  USER_CREATED: "Thêm nhân viên",
  USER_UPDATED: "Cập nhật nhân viên",
  PROFILE_UPDATED: "Cập nhật hồ sơ",
  PASSWORD_CHANGED: "Đổi mật khẩu",
  PASSWORD_RESET: "Đặt lại mật khẩu",
  SESSIONS_REVOKED: "Thu hồi phiên đăng nhập",
  SETTINGS_UPDATED: "Cập nhật cài đặt",
  ACCESS_POLICY_UPDATED: "Cập nhật quyền và phân hệ",
};
export const displayAction = (action: string) =>
  ACTION_LABELS[action] ?? action;
const date = (value: string) =>
  new Date(value).toLocaleString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
    timeZone: "Asia/Ho_Chi_Minh",
  });
function RecentOrders({ status }: { status: ProductionStatus | "" }) {
  const { user } = useAuth();
  const recent = useQuery({
    queryKey: ["production_orders", "recent", user!.id, status],
    queryFn: () =>
      api<Page<ProductionOrder>>(
        endpoint("production-orders", {
          sort: "updatedAt",
          direction: "desc",
          pageSize: 5,
          status,
        }),
      ),
  });
  return (
    <section className="surface recent-orders">
      <div className="section-heading">
        <h2>{status ? PRODUCTION_LABELS[status] : "Lệnh mới cập nhật"}</h2>
        <a href="#production" className="subtle-link">
          Tất cả lệnh <ArrowRight size={15} />
        </a>
      </div>
      {recent.isPending ? (
        <LoadingSkeleton rows={4} />
      ) : recent.error ? (
        <ErrorState error={recent.error} retry={() => void recent.refetch()} />
      ) : recent.data.items.length ? (
        <ul aria-live="polite">
          {recent.data.items.map((order) => (
            <li key={order.id}>
              <a href={"#production/" + order.id}>
                <span className="order-symbol">
                  <FileText size={19} />
                </span>
                <span className="order-caption">
                  <strong>{order.title}</strong>
                  <small>
                    {[
                      order.code || "Nháp",
                      order.machine,
                      localNumber(order.totalSheets) + " tờ",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </small>
                </span>
                {order.isUrgent && (
                  <span className="status-badge urgent">Khẩn</span>
                )}
                <PrintStatus status={order.status} />
                <ChevronRight size={16} />
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          title={
            status ? "Không có lệnh ở trạng thái này" : "Chưa có lệnh sản xuất"
          }
          description={
            status
              ? "Chọn lại thẻ đang lọc để xem các lệnh mới cập nhật."
              : "Các lệnh bạn có quyền xem sẽ xuất hiện tại đây."
          }
        />
      )}
    </section>
  );
}
export function DashboardOverview() {
  const { user } = useAuth();
  const access = useAccess();
  const [status, setStatus] = useState<ProductionStatus | "">("");
  const workspace = WORKSPACE[user!.role];
  const privileged = canManageUsers(user!.role);
  const audit = useQuery({
    queryKey: ["audit", "recent", user!.id],
    queryFn: () => api<Page<AuditEntry>>("/audit"),
    enabled: privileged,
    refetchInterval: 15000,
  });
  const canCreate = access.data?.permissions.canCreateProductionOrder;
  const first = workspace.focus[0];
  const links = [
    ...new Set([
      ...workspace.focus,
      "production",
      ...(access.data?.permissions.canViewReports ? ["reports"] : []),
      "help",
      "users",
      "profile",
    ]),
  ].slice(0, 5);
  return (
    <div className="overview">
      <section className="workshop-hero print-backdrop">
        <div>
          <h1>{workspace.title}</h1>
          <p>Xin chào, {user!.name}!</p>
          <div className="workshop-date">
            <CalendarDays size={16} />
            {new Date().toLocaleDateString("vi-VN", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
              timeZone: "Asia/Ho_Chi_Minh",
            })}
          </div>
          <Button asChild variant="secondary">
            {canCreate ? (
              <a href="#production/new">
                <Plus /> Tạo lệnh sản xuất
              </a>
            ) : (
              <a href={"#" + first}>
                {PAGE_LABELS[first]} <ArrowRight />
              </a>
            )}
          </Button>
        </div>
        <img src="/press.svg" width="740" height="456" alt="" />
      </section>
      <ProductionOverview value={status} onChange={setStatus} />
      <div className="overview-panels">
        <RecentOrders status={status} />
        <section className="surface shortcuts">
          <div className="section-heading">
            <h2>Truy cập nhanh</h2>
            <Zap size={18} />
          </div>
          {links.map((id, index) => {
            const Icon = ICONS[id];
            return (
              <a
                key={id}
                href={"#" + id}
                data-tone={["blue", "violet", "green", "amber", "blue"][index]}
              >
                <span className="tone-icon">
                  <Icon size={18} />
                </span>
                {PAGE_LABELS[id]}
                <ArrowUpRight size={16} />
              </a>
            );
          })}
        </section>
      </div>
      {privileged && (
        <section className="surface">
          <div className="section-heading">
            <h2>Hoạt động gần đây</h2>
            <a href="#audit" className="subtle-link">
              Xem nhật ký <ArrowRight size={15} />
            </a>
          </div>
          {audit.isPending ? (
            <LoadingSkeleton rows={3} />
          ) : audit.error ? (
            <ErrorState
              error={audit.error}
              retry={() => void audit.refetch()}
            />
          ) : (
            <ActivityTimeline
              items={audit.data.items.slice(0, 4).map((item) => ({
                id: item.id,
                title: displayAction(item.action),
                description: item.actorName,
                time: date(item.createdAt),
              }))}
            />
          )}
        </section>
      )}
    </div>
  );
}
export function AuditPage() {
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const result = useQuery({
    queryKey: ["audit", user!.id, page],
    queryFn: () => api<Page<AuditEntry>>(`/audit?page=${page}`),
    enabled: canManageUsers(user!.role),
  });
  if (!canManageUsers(user!.role))
    return (
      <EmptyState
        title="Không có quyền truy cập"
        description="Nhật ký quản trị chỉ dành cho quản trị viên."
      />
    );
  return (
    <>
      <PageHeader
        eyebrow="KIỂM SOÁT HỆ THỐNG"
        title="Nhật ký hoạt động"
        description="Theo dõi các thao tác tài khoản và cấu hình đã được ghi nhận."
      />
      <section className="surface audit-surface">
        {result.isPending ? (
          <LoadingSkeleton />
        ) : result.error ? (
          <ErrorState
            error={result.error}
            retry={() => void result.refetch()}
          />
        ) : (
          <ActivityTimeline
            items={result.data!.items.map((item) => ({
              id: item.id,
              title: displayAction(item.action),
              description: item.actorName,
              time: date(item.createdAt),
            }))}
          />
        )}
        <div className="table-pagination">
          <span>Trang {page}</span>
          <div>
            <Button
              variant="outline"
              disabled={page === 1}
              onClick={() => setPage(page - 1)}
            >
              Trước
            </Button>
            <Button
              variant="outline"
              disabled={!result.data || page * 30 >= result.data.total}
              onClick={() => setPage(page + 1)}
            >
              Sau
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
