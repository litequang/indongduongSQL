import { useQuery } from "@tanstack/react-query";
import type { OperationalSnapshot } from "../../../shared/operations";
import { useAuth } from "../../context/AuthContext";
import { api } from "../../services/api";
import { Button } from "../ui/button";
import { ErrorState } from "../common";

const formatter = new Intl.NumberFormat("vi-VN");
const date = (value: string) =>
  new Date(value).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });
const number = (value: number | null) =>
  value === null ? "Chưa đo được" : formatter.format(value);
const bytes = (value: number) =>
  (value / 1024 ** 2).toLocaleString("vi-VN", { maximumFractionDigits: 2 }) +
  " MiB";

export function OperationsMetrics() {
  const { user } = useAuth();
  const metrics = useQuery({
    queryKey: ["operations-metrics", user?.id],
    queryFn: () => api<OperationalSnapshot>("/operations/metrics"),
    // Expensive aggregate data is explicitly requested by the operator.
    enabled: false,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  if (user?.role !== "DEVELOPER") return null;
  const data = metrics.data;
  return (
    <section className="surface production-panel">
      <h2>Chỉ số vận hành</h2>
      <p>
        Chụp số liệu theo yêu cầu. Không tự theo dõi nền hoặc lưu nội dung yêu
        cầu. Thống kê Node và kết nối SQL chỉ là tiến trình HawkHost đang trả
        lời, không phải toàn bộ tài khoản hosting.
      </p>
      <Button
        variant="outline"
        disabled={metrics.isFetching}
        onClick={() => void metrics.refetch()}
      >
        {metrics.isFetching ? "Đang lấy chỉ số…" : "Lấy chỉ số vận hành"}
      </Button>
      {metrics.error && (
        <ErrorState
          error={metrics.error}
          retry={() => void metrics.refetch()}
        />
      )}
      {data && (
        <>
          <p>Thời điểm lấy số liệu: {date(data.sampledAt)}</p>
          <section className="business-subsection">
            <h3>API · {data.api.windowMinutes} phút gần nhất</h3>
            <p>
              {number(data.api.completed)} phản hồi ·{" "}
              {number(data.api.errors5xx)} lỗi máy chủ (5xx) ·{" "}
              {number(data.api.aborted)} yêu cầu ngắt kết nối ·{" "}
              {number(data.api.inFlight)} đang xử lý
            </p>
            <p>
              Thời gian phản hồi trung bình:{" "}
              {data.api.meanMs === null
                ? "Chưa có mẫu"
                : number(data.api.meanMs) + " ms"}{" "}
              · cao nhất:{" "}
              {data.api.maxMs === null
                ? "Chưa có mẫu"
                : number(data.api.maxMs) + " ms"}
            </p>
            <small>
              Đo từ khi Node nhận yêu cầu đến khi gửi xong phản hồi; không bao
              gồm mạng hoặc thời gian trình duyệt render.
            </small>
          </section>
          <section className="business-subsection">
            <h3>Tiến trình / MariaDB</h3>
            <p>
              RAM tiến trình: {bytes(data.process.residentBytes)} · heap đang
              dùng: {bytes(data.process.heapUsedBytes)}
            </p>
            <p>Thời gian chạy: {number(data.process.uptimeSeconds)} giây</p>
            <p>
              Đang dùng {number(data.database.inUse)}/
              {number(data.database.connectionLimit)} kết nối · mở{" "}
              {number(data.database.open)} · rảnh {number(data.database.idle)}
            </p>
            <p>
              Yêu cầu chờ kết nối: {number(data.database.waiting)}/
              {number(data.database.queueLimit)}
            </p>
            <small>
              Chỉ số pool tại một thời điểm; có thể thay đổi ngay sau khi tải.
            </small>
          </section>
          <section className="business-subsection">
            <h3>Kho ảnh riêng (theo đăng ký SQL)</h3>
            <p>
              Đang dùng: {number(data.storage.activeCount)} ảnh ·{" "}
              {bytes(data.storage.activeBytes)}
            </p>
            <p>
              Thuộc kho hosting: {number(data.storage.localCount)} ảnh ·{" "}
              {bytes(data.storage.localBytes)}
            </p>
            <p>
              Chờ hoàn tất: {number(data.storage.stagedCount)} ảnh ·{" "}
              {bytes(data.storage.stagedBytes)} · bản ghi đã xóa:{" "}
              {number(data.storage.deletedCount)}
            </p>
            <small>
              Không tính bản sao lưu, bản sao R2, thumbnail hoặc tệp mồ côi;
              không phải hạn mức dung lượng đĩa của hosting.
            </small>
          </section>
          <section className="business-subsection">
            <h3>Lượt kiểm tra ảnh gần nhất trên R2</h3>
            {data.lastImageVerify ? (
              <p>
                Bắt đầu {date(data.lastImageVerify.startedAt)} ·{" "}
                {number(data.lastImageVerify.ok)}/
                {number(data.lastImageVerify.total)} ảnh đạt ·{" "}
                {number(data.lastImageVerify.failed)} lỗi ·{" "}
                {number(data.lastImageVerify.pending)} chưa kiểm tra
              </p>
            ) : (
              <p>Chưa ghi nhận lượt kiểm tra ảnh.</p>
            )}
            <small>
              Chỉ là kết quả một nhóm ảnh tối đa 500 bản ghi; không chứng minh
              toàn bộ kho ảnh hoặc MariaDB đã sao lưu.
            </small>
          </section>
        </>
      )}
      <section className="business-subsection">
        <h3>Sao lưu đồng bộ dữ liệu và ảnh</h3>
        <p>
          <strong>Chưa tự động cấu hình sao lưu MariaDB + ảnh.</strong> Thực
          hiện theo hướng dẫn trong gói cài đặt docs/OPERATIONS.md. Ảnh R2 có
          thể dùng tác vụ sao lưu và kiểm tra phía dưới; ảnh hosting được lưu
          trong thư mục riêng của ứng dụng (.idd-images hoặc IMAGE_STORAGE_DIR).
        </p>
        <ol>
          <li>
            Chọn thời gian dừng ghi: thông báo người dùng ngừng thao tác. Nếu
            dùng R2, hoàn tất các nhóm sao lưu và kiểm tra ảnh trong lúc app còn
            chạy, không cho phép thay đổi nghiệp vụ.
          </li>
          <li>
            Xuất đúng database MariaDB và sao chép toàn bộ ảnh riêng (hosting và
            R2 nếu dùng) thuộc cùng mốc thời gian.
          </li>
          <li>
            Lưu vào nơi riêng, không public_html, giữ bản gốc, kiểm tra checksum
            và thử khôi phục vào database thử nghiệm riêng.
          </li>
        </ol>
        <p>
          Chưa bật tự động dọn lịch sử. Chỉ xóa theo chính sách lưu trữ đã thống
          nhất và sao lưu đã xác minh.
        </p>
      </section>
    </section>
  );
}
