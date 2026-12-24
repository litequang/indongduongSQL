# In Đông Dương SQL

**Gói cài cho HawkHost:** [GitHub Releases/latest](https://github.com/litequang/indongduongSQL/releases/latest) (tải file ZIP có phiên bản trong Assets sau CI xanh). [Hướng dẫn cài](docs/CAI_HAWKHOST.md) · [Phát hành tự động](docs/RELEASE_WORKFLOW.md) · [Vận hành và sao lưu](docs/OPERATIONS.md).

Không gian quản lý xưởng in độc lập: **React + TypeScript + Vite/PWA, Express, MariaDB**. Design System shadcn/ui + Radix, Tailwind v4, TanStack Query/Table, Lucide. Mục tiêu Hawk Host/cPanel/Passenger; chưa triển khai hosting.

Đã triển khai nền tảng SQL và các phân hệ khách hàng/import, đơn bán, thư viện mẫu, sản xuất/kẽm, gia công/nghiệm thu, kho/xuất nguyên đơn và giao hàng. Phase 03 bổ sung ảnh riêng tư, nháp ảnh thiết bị, thông báo và backup/verify/khôi phục ảnh thiếu. Phase 04 bổ sung báo cáo SQL/Recharts/CSV, quyền cá nhân/vai trò, công tắc phân hệ, avatar riêng tư và Hướng dẫn sử dụng trong menu. Khi chưa cấu hình R2, ảnh được lưu riêng trên máy chủ. Đọc docs/CAI_HAWKHOST.md để sao lưu và chuyển ảnh sang R2. Các quyết định còn mở xem [PROJECT_STATUS](docs/PROJECT_STATUS.md). Không có thao tác thành công giả.

Không cần Firebase Console. Không chuyển dữ liệu/tài khoản/mật khẩu Firebase cũ. Cây tham khảo đã được gỡ sau đối chiếu; nguồn gốc, checkpoint Git và kiểm thử thay thế ở [PHASE_04_PARITY](docs/PHASE_04_PARITY.md).

## Cài mới

1. Dùng Node **22.22.2**, npm **10.9.7**, MariaDB **11.4.x** (đã kiểm thử 11.4.9). Clone repository đích và chọn branch nhiệm vụ; kiểm tra status trước khi sửa.
2. `npm ci`. Sao chép `.env.example` thành `.env` riêng.
3. Tạo database MariaDB mới và tài khoản riêng. Điền DB_*; DB_EXPECTED_NAME phải trùng DB_NAME. Không dùng root hoặc database dự án khác. Chi tiết quyền/Windows portable: [LOCAL_SETUP_WINDOWS](docs/LOCAL_SETUP_WINDOWS.md).
4. Đặt APP_ORIGIN=`http://localhost:4100`, `npm run setup:secret` nếu chưa có khóa. Khóa chỉ nằm trong `.env` riêng, không đưa vào Git/chat công khai.
5. `npm run db:migrate`, rồi `npm run dev`. Mở **http://localhost:4100**.
6. Thiết lập thông tin công ty, tài khoản Developer và nhập khóa riêng từ `.env`. Không có tài khoản/mật khẩu mặc định. Sau setup, đăng nhập bằng tài khoản vừa tạo; setup vĩnh viễn đóng.

Khởi động lại: đảm bảo MariaDB riêng đang chạy, mở thư mục repository và chạy `npm run dev`. Helper Windows tùy chọn `npm run local:db` đọc MARIADB_EXECUTABLE/MARIADB_CONFIG riêng của máy. Build: `npm run build`; start từ `app.cjs`: `npm start`. NODE_ENV=development dùng Vite; test dùng static build; production yêu cầu HTTPS và cấu hình hosting được xác minh.

## Kiểm tra chất lượng

```powershell
npm run typecheck
npm run lint
npm test
npm run test:regression
$env:ALLOW_TEST_DATABASE='1'
npm run test:integration
npm run build
npm run check:runtime
npm run test:restart
npx playwright install chromium
npm run test:e2e
```

Test DB/account phải khác DB ứng dụng và tên bắt đầu indongduong_sql_test. Harness chỉ reset dữ liệu tổng hợp khi opt-in; không DROP/TRUNCATE. Không chạy integration/E2E đồng thời trên cùng test DB. CI dùng MariaDB service riêng, không kết nối production. Ảnh/trace ở `.local/screenshots`, test-results, playwright-report (không commit). Kết quả thực tế: [TEST_REPORT](docs/TEST_REPORT.md).

`test:restart` tự chuẩn bị lại fixture 02C trong DB test trước khi so sánh hai tiến trình Node; không phụ thuộc suite cuối cùng để lại dữ liệu gì. Hướng dẫn cấu hình bucket dev riêng, nháp thiết bị và backup ảnh: [PRIVATE_OPERATIONS](docs/PRIVATE_OPERATIONS.md). Backup ảnh không thay thế backup MariaDB của vận hành hosting.

## Tài liệu và phối hợp PC/Cloud

- [AGENTS](AGENTS.md): quy tắc bắt buộc; [APP_MAP](docs/APP_MAP.md): chủ sở hữu module.
- [PROJECT_STATUS](docs/PROJECT_STATUS.md), [HANDOFF](docs/HANDOFF.md), [DECISIONS](docs/DECISIONS.md): trạng thái/điểm bàn giao/quyết định.
- [Roadmap](docs/SQL_MIGRATION_ROADMAP.md), [Feature parity](docs/FEATURE_PARITY_MATRIX.md), [Phase 02 handoff](docs/PHASE_02_HANDOFF.md).
- [SQL architecture](docs/SQL_ARCHITECTURE.md), [schema/ERD](docs/DATABASE_SCHEMA.md), [API](docs/API_CONTRACT.md), [authorization](docs/AUTHORIZATION_MATRIX.md).
- [UI architecture](docs/UI_UX_ARCHITECTURE.md), [Design System](docs/DESIGN_SYSTEM.md), [Role workspaces](docs/ROLE_WORKSPACES.md), [components](docs/UI_COMPONENT_INVENTORY.md).
- [Hawk Host preparation](docs/HAWKHOST_DEPLOYMENT.md), [third-party notices](THIRD_PARTY_NOTICES.md), [source provenance](docs/SOURCE_PROVENANCE.md).

GitHub là nguồn chính thức. Một writer mỗi branch; PC/Cloud song song dùng branch riêng. Không force push, không tự merge main/PR, không thay đổi repo Firebase gốc/Thờ Phượng Pro. Branch PC hiện tại `codex/phase-04-parity-cleanup`, code đã kiểm thử `7a8750a`, dựa trên bàn giao Phase 03 `aacd3fb`; main chưa được merge SQL. Phase 04 đã được giao trong nhiệm vụ này; Phase 05 deployment cần cho phép riêng. Nghiệm thu R2 dev thật, thiết bị vật lý và Hawk Host còn LOCAL_VALIDATION_REQUIRED.
