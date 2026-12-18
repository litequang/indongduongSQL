import { useQuery } from "@tanstack/react-query";
import {
  Clock3,
  CircleCheck,
  Printer,
  ListOrdered,
  ArrowUpRight,
} from "lucide-react";
import {
  PRODUCTION_LABELS,
  type ProductionOrder,
  type ProductionStatus,
} from "../../../shared/production";
import type { Page } from "../../../shared/contracts";
import { useAuth } from "../../context/AuthContext";
import { api } from "../../services/api";
import { endpoint, localNumber } from "../business/common";
import { ErrorState } from "../common";

const stages = [
  { status: "WAITING_ACCEPTANCE", Icon: Clock3, tone: "amber" },
  { status: "WAITING_PRINT", Icon: ListOrdered, tone: "violet" },
  { status: "PRINTING", Icon: Printer, tone: "blue" },
  { status: "PRINTED", Icon: CircleCheck, tone: "green" },
] as const;

export function PrintStatus({ status }: { status: ProductionStatus }) {
  return (
    <span className="status-badge print-status" data-status={status}>
      <i />
      {PRODUCTION_LABELS[status]}
    </span>
  );
}

export function ProductionOverview({
  value,
  onChange,
}: {
  value: string;
  onChange: (status: ProductionStatus | "") => void;
}) {
  const { user } = useAuth();
  const counts = useQuery({
    queryKey: ["production_orders", "dashboard", user!.id],
    queryFn: () =>
      Promise.all(
        stages.map(async ({ status }) => {
          const result = await api<Page<ProductionOrder>>(
            endpoint("production-orders", { status, pageSize: 1 }),
          );
          return result.total;
        }),
      ),
  });
  if (counts.error)
    return (
      <ErrorState error={counts.error} retry={() => void counts.refetch()} />
    );
  return (
    <div
      className="production-stats"
      role="group"
      aria-label="Lọc theo trạng thái lệnh in"
    >
      {stages.map(({ status, Icon, tone }, index) => (
        <button
          key={status}
          type="button"
          aria-pressed={status === value}
          data-tone={tone}
          onClick={() => onChange(status === value ? "" : status)}
        >
          <span className="tone-icon">
            <Icon size={21} />
          </span>
          <span className="stat-label">{PRODUCTION_LABELS[status]}</span>
          <strong>{counts.data ? localNumber(counts.data[index]) : "…"}</strong>
          <ArrowUpRight size={16} />
        </button>
      ))}
    </div>
  );
}
