import { useEffect, useState, lazy, Suspense } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Clock3, ShieldCheck } from "lucide-react";
import { useAuth } from "./context/AuthContext";
import { ConfigProvider, useConfig } from "./context/ConfigContext";
import { bootstrapService } from "./services/bootstrapService";
import { BootstrapFirstRun } from "./components/BootstrapFirstRun";
import { LoginModal } from "./components/LoginModal";
import { AppShell } from "./components/AppShell";
import { DashboardOverview, AuditPage } from "./components/DashboardOverview";
import { MODULES } from "./components/workspaces";
import {
  ErrorState,
  LoadingSkeleton,
  PageHeader,
  EmptyState,
  Message,
} from "./components/common";
import { Button } from "./components/ui/button";
import { idSchema } from "../shared/business";
import type { ProductionInput } from "../shared/production";
import { seedFromQueue } from "./components/production/production-seed";
const UserManagementModal = lazy(() =>
  import("./components/UserManagementModal").then((m) => ({
    default: m.UserManagementModal,
  })),
);
const UserProfileModal = lazy(() =>
  import("./components/UserProfileModal").then((m) => ({
    default: m.UserProfileModal,
  })),
);
const SettingsModal = lazy(() =>
  import("./components/SettingsModal").then((m) => ({
    default: m.SettingsModal,
  })),
);
const Customers = lazy(() =>
  import("./components/business/Customers").then((m) => ({
    default: m.Customers,
  })),
);
const Sales = lazy(() =>
  import("./components/business/Sales").then((m) => ({ default: m.Sales })),
);
const Designs = lazy(() =>
  import("./components/business/Designs").then((m) => ({ default: m.Designs })),
);
const Production = lazy(() =>
  import("./components/production/Production").then((m) => ({
    default: m.Production,
  })),
);
const DesignerQueue = lazy(() =>
  import("./components/production/DesignerQueue").then((m) => ({
    default: m.DesignerQueue,
  })),
);
const Finishing = lazy(() =>
  import("./components/fulfillment/Finishing").then((m) => ({
    default: m.Finishing,
  })),
);
const Logistics = lazy(() =>
  import("./components/fulfillment/Logistics").then((m) => ({
    default: m.Logistics,
  })),
);
const Storage = lazy(() =>
  import("./components/private/Storage").then((m) => ({ default: m.Storage })),
);
const UserGuide = lazy(() =>
  import("./components/UserGuide").then((m) => ({ default: m.UserGuide })),
);
const Reports = lazy(() =>
  import("./components/Reports").then((m) => ({ default: m.Reports })),
);
import { useAccess } from "./services/access";
import { FEATURES, type Feature } from "../shared/access";
export default function App() {
  const auth = useAuth();
  const setup = useQuery({
    queryKey: ["setup"],
    queryFn: bootstrapService.status,
    enabled: !auth.user,
  });
  if (auth.loading || (!auth.user && setup.isPending))
    return (
      <div className="startup-state">
        <LoadingSkeleton rows={3} />
        <p>Đang mở không gian làm việc…</p>
      </div>
    );
  if (auth.error)
    return (
      <div className="startup-state">
        <ErrorState error={auth.error} retry={() => void auth.refresh()} />
      </div>
    );
  if (!auth.user && setup.error)
    return (
      <div className="startup-state">
        <ErrorState error={setup.error} retry={() => void setup.refetch()} />
      </div>
    );
  if (!auth.user)
    return setup.data?.initialized ? (
      <LoginModal />
    ) : (
      <BootstrapFirstRun enabled={!!setup.data?.setupEnabled} />
    );
  return (
    <ConfigProvider>
      <Workspace />
    </ConfigProvider>
  );
}
function Workspace() {
  const [productionSeed, setProductionSeed] = useState<ProductionInput>();
  const [route, setRoute] = useState(() => location.hash.slice(1) || "home");
  const [page, selection] = route.split("/");
  const { user } = useAuth();
  const showBusiness = MODULES.some(
    (module) => module.id === page && module.roles.includes(user!.role),
  );
  const { error, loading, refresh } = useConfig();
  const access = useAccess();
  const moduleFeature: Record<string, Feature> = {
    customers: "customer",
    sales: "salesOrder",
    design: "sampleLibrary",
    warehouse: "warehouseDispatch",
    shipping: "shipping",
  };
  useEffect(() => {
    const update = () => {
      // A selection from the design queue belongs only to that composer.
      if (location.hash !== "#production/new") setProductionSeed(undefined);
      setRoute(location.hash.slice(1) || "home");
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  return (
    <AppShell page={page}>
      {moduleFeature[page] &&
        access.data?.features[moduleFeature[page]] === false && (
          <Message>
            Phân hệ {FEATURES[moduleFeature[page]]} đang tạm dừng thao tác ghi.
            Bạn vẫn có thể tra cứu lịch sử.
          </Message>
        )}
      <Suspense fallback={<LoadingSkeleton />}>
        {error ? (
          <ErrorState error={error} retry={() => void refresh()} />
        ) : loading ? (
          <LoadingSkeleton />
        ) : page === "home" ? (
          <DashboardOverview />
        ) : page === "users" ? (
          <UserManagementModal />
        ) : page === "profile" ? (
          <UserProfileModal />
        ) : page === "settings" ? (
          <SettingsModal />
        ) : page === "audit" ? (
          <AuditPage />
        ) : page === "storage" ? (
          <Storage />
        ) : page === "reports" && showBusiness ? (
          <Reports />
        ) : page === "help" ? (
          <UserGuide />
        ) : page === "customers" && showBusiness ? (
          <Customers />
        ) : page === "sales" && showBusiness ? (
          <Sales
            selection={
              selection === "new" || idSchema.safeParse(selection).success
                ? selection
                : undefined
            }
          />
        ) : page === "design" && showBusiness ? (
          <Designs />
        ) : page === "design-queue" && showBusiness ? (
          <DesignerQueue
            onCompose={(items) => {
              setProductionSeed(seedFromQueue(items));
              location.hash = "production/new";
            }}
          />
        ) : (page === "production" || page === "plates") && showBusiness ? (
          <Production
            plates={page === "plates"}
            seed={productionSeed}
            selection={
              selection === "new" || idSchema.safeParse(selection).success
                ? selection
                : undefined
            }
          />
        ) : page === "finishing" && showBusiness ? (
          <Finishing />
        ) : (page === "warehouse" || page === "shipping") && showBusiness ? (
          <Logistics key={page} shipping={page === "shipping"} />
        ) : (
          <UnavailableModule id={page} />
        )}
      </Suspense>
    </AppShell>
  );
}
function UnavailableModule({ id }: { id: string }) {
  const { user } = useAuth();
  const module = MODULES.find((m) => m.id === id);
  if (!module || !module.roles.includes(user!.role))
    return (
      <EmptyState
        title="Màn hình không khả dụng"
        description="Chọn một phân hệ trong menu để tiếp tục."
        action={
          <Button asChild>
            <a href="#home">Về tổng quan</a>
          </Button>
        }
      />
    );
  return (
    <>
      <PageHeader
        eyebrow="PHÂN HỆ NGHIỆP VỤ"
        title={module.label}
        description={module.description}
      />
      <section className="surface unavailable-surface">
        <div className="coming-icon">
          <Clock3 size={30} />
        </div>
        <span className="status-badge neutral">Đang chuẩn bị</span>
        <h2>Phân hệ chưa khả dụng</h2>
        <p>
          Chức năng này đang được chuyển đổi sang hệ thống mới. Hiện chưa thể
          tạo hoặc cập nhật dữ liệu tại đây.
        </p>
        <div className="unavailable-details">
          <ShieldCheck size={20} />
          <span>
            Quy trình và phân quyền sẽ được kiểm thử trước khi đưa vào sử dụng.
          </span>
        </div>
        <Button asChild variant="outline">
          <a href="#home">
            Về không gian làm việc
            <ArrowRight />
          </a>
        </Button>
      </section>
      <Message>
        Không có dữ liệu minh họa hoặc thao tác ghi nghiệp vụ trên màn hình này.
      </Message>
    </>
  );
}
