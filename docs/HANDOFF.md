# Cloud · PWA, Release và vận hành

Base 755af3a. Từ nay gói chính thức được CI phát hành tại [GitHub Releases](https://github.com/litequang/indongduongSQL/releases/latest); ZIP lịch sử trong docs/downloads không phải bản mới. Chỉ cập nhật main sau CI branch xanh và đối chiếu SHA. Chưa deploy HawkHost, giữ .env, database, ảnh và node_modules. Xem OPERATIONS.md trước khi sao lưu.

---

# Cloud · Tối ưu hiệu năng

Base 5ab5a9b, mã tối ưu 2ec5fbb, kiểm thử điều chỉnh tại 9c759af. Gói ZIP 20261224.111943 · 8a1bff tại docs/downloads/indongduongSQL-hawkhost.zip trên nhánh codex/optimize-hawkhost. Kiểm thử local Node 22.22.2/npm 10.9.7 đạt typecheck, lint, 23 ca unit/regression, build và runtime check. CI 51508034626 PASS toàn bộ, gồm MariaDB và 29/29 Playwright; sẵn sàng fast-forward main và codex/quick-print-colors. Không chạm dữ liệu. Giữ cấu hình và ảnh; không cần migrate mới.

Sửa lỗi đăng nhập: giữ nguyên query phiên được UI theo dõi và xóa cache dữ liệu tài khoản cũ. CI trước dừng sau bước đăng nhập; unit test hồi quy xác nhận UI nhận phiên ngay, không phụ thuộc polling.

CI lần 2 đã vượt qua 25/29 Playwright, nhưng đổi mật khẩu còn dùng query clear cũ. Đã gom đổi mật khẩu, thu hồi phiên trên mọi thiết bị và logout về hàm endSession, bổ sung kiểm thử revoke-all. CI lần 3 (51508034626) đã PASS 29/29 Playwright, bao gồm đổi mật khẩu, revoke-all, và WCAG Dark Mode.

---

# Cloud · Phiên bản bản build

Từ e9db488 đến checkpoint mã d470fe3. Gói ZIP 20261224.102248 · d7434a tại docs/downloads/indongduongSQL-hawkhost.zip. Các nhánh codex/quick-print-colors và main được chủ dự án yêu cầu cập nhật fast-forward. Lệnh dựng npm ci, npm run build, node scripts/package-hawkhost.mjs; giữ .env, ảnh và database. Xem CAI_HAWKHOST.md và TEST_REPORT.md. Chưa triển khai hosting.

---

# Cloud · Đồng bộ màu ra lệnh in nhanh

`codex/quick-print-colors` · `9c5ed50dde56f5208ba17588c1c2f31bdc0b9f98`

Từ codex/compact-print-details (debfcb7). Đã sửa src/styles/quick-print.css và tạo lại docs/downloads/indongduongSQL-hawkhost.zip. Xem TEST_REPORT. Bước tiếp theo trên máy thử có MariaDB là chạy npm run test:e2e -- phase-02b.spec.ts trước khi duyệt triển khai.

---

# Cloud · Tùy chỉnh lệnh in gọn hơn

`codex/compact-print-details` · `f4fbe977450b7bbfb0a6e84f9584ba5f8228a1a8`

Từ 1b94a67. Thay đổi QuickComposer.tsx, quick-print.css và phase-02b.spec.ts. Gói docs/downloads/indongduongSQL-hawkhost.zip được đóng lại. Giữ .env, node_modules và thư mục ảnh. Chạy npm run check:host, restart Passenger và tải lại PWA. Xem TEST_REPORT.

---

# Cloud · Ra lệnh in nhanh

`codex/quick-print` · `8a64cccfe46b2fb132c8f42b9eccd6badd06ba6c`

Từ 47e709a. Thay đổi QuickComposer, ImageAttachment, quick-print.css, quick-order-parser.ts, printer-matching.ts, UserGuide và kiểm thử. Cài theo CAI_HAWKHOST.md, giữ .env và thư mục ảnh. Chạy npm run check:host, restart Passenger, tải lại PWA và thử nhập lệnh trên thiết bị thực. Xem TEST_REPORT. Không cần chuyển dữ liệu.

---

# Cloud · Lưu ảnh cùng bản ghi trên hosting

`codex/host-image-save` · `72dae5df53d59ed7a15a83cdefe9813dba2b1672`

Từ 60b1afa. ImageAttachment và bốn biểu mẫu chờ xác minh ảnh mới trước khi ghi SQL. Ảnh nháp khôi phục cần tải thủ công. UserManagementModal hiển thị avatar. Gói docs/downloads/indongduongSQL-hawkhost.zip đã đối chiếu với GitHub. Xem CAI_HAWKHOST.md, giữ .env và thư mục ảnh riêng, chạy npm run check:host rồi restart Passenger và tải lại ứng dụng. Thử lưu avatar và mở lại trên máy thật. Chưa triển khai.

---

# Cloud · Ảnh riêng trên hosting

`codex/hawkhost-images` · `7b83285a39adc90e2b5b0cdc084b33cf2f4ddb39`

Từ 4286165, không đổi migration 001–009. server/storage/host.ts, registry.ts, routes/private-operations.ts và giao diện Storage, ImageAttachment hỗ trợ lưu riêng, xem trước theo quyền và chuyển ảnh đã kiểm chứng. Đọc CAI_HAWKHOST.md. Giữ thư mục ảnh, .env và MariaDB khi nâng cấp. Chạy npm run check:host trong gói cài. Khi cấu hình R2, Developer chuyển từng lượt tối đa 20 ảnh. Ảnh đã chuyển phụ thuộc R2. Tệp gốc giữ lại để đối chiếu. Chưa kiểm tra tài khoản thật, R2 thật hay lỗi 503 của chủ xưởng.

---

# Cloud · Bàn giao gói cài Hawk Host

Từ `019723e` đến `623a97039191da1f4900b669345f3b643bbdee5c` trên `codex/workshop-hawkhost`. Tệp ZIP tại commit `c8cc889`. Môi trường Linux, Node 22.22.2, npm 10.9.7, MariaDB 11.4.14. Máy chủ thật chưa được truy cập. Người dùng tự tải lên theo [CAI_HAWKHOST](CAI_HAWKHOST.md).

- Migration 009, server/services/workshop.ts và các dịch vụ production, fulfillment, sales-progress xử lý đầu vào trực tiếp, giữ tồn, tăng nhu cầu, cách ly, duyệt và nghiệm thu bù. Tác vụ ghi được khóa theo giao dịch và có mã yêu cầu. Chỉ quản lý và Admin duyệt. Ảnh tùy chọn dùng registry riêng. Chi phí và vật tư do quản lý nhập thủ công.
- Sales, Workshop, Finishing, Logistics và Production cung cấp các thao tác. Kho nhận từng phần cho đơn đã xác nhận. Chỉ giữ từ lô độc lập cùng tên, kho xác minh quy cách. Mỗi phân bổ gốc có một yêu cầu mở. Nếu lần bù vẫn lỗi, lập yêu cầu tiếp từ lần nghiệm thu vừa rồi. Lệnh cũ trùng phân bổ và số lượng có thể được nối khi duyệt. Kiểm tra trước nếu có lệnh tồn cũ. Hàng đã giao trả hỏng vẫn cần quy trình riêng.
- Dựng lại bằng `npm ci`, `npm run build`, `node scripts/package-hawkhost.mjs`. Kiểm tra `npm run check:host` trong bản giải nén. Công cụ migration không sử dụng khóa tạo Developer. Web vẫn kiểm tra khóa. Cần đối chiếu cấu hình cPanel và Terminal cùng nhật ký Passenger khi gặp 503. Nghiệm thu R2, thiết bị thật và hosting còn chờ.

---

# Bàn giao Cloud · Giao diện xưởng in

Nhánh `codex/modern-workshop-ui` kế thừa bản SQL Phase 04 tại `35edbb2fc1f3778f561d7304399dfa872d6f265b`. Checkpoint giao diện `28d3672bf92d20ae3b1f0740f92001dabb4361eb`. Cloud làm việc riêng trên nhánh này, đã đẩy mã và bàn giao sau commit tài liệu. Chưa gộp main, chưa triển khai. Repo Firebase gốc chỉ dùng để đối chiếu.

- `src/components/AuthLayout.tsx`, `LoginModal.tsx`, `public/icon.svg`, `public/press.svg` và `src/styles/auth.css` dùng chung nhận diện cho thiết lập, đăng nhập và tổng quan. Inter được đóng gói cục bộ trong PWA.
- `AppShell.tsx`, `navigation.ts`, `workspaces.ts` và `src/index.css` gom menu theo công việc, điều chỉnh chữ, bảng, biểu mẫu và giao diện sáng/tối. Ô chọn ảnh co theo chiều rộng hộp thoại tạo mẫu trên điện thoại.
- `DashboardOverview.tsx`, `production/ProductionOverview.tsx`, `production/Production.tsx` và `src/styles/overview.css` dùng API lệnh hiện có. Bốn bộ đếm phản ánh từng trạng thái trên toàn bộ thời gian theo phạm vi truy cập. Chọn lại thẻ để bỏ lọc. Danh sách trang chủ giới hạn năm lệnh mới cập nhật. Tổng các thẻ không đại diện cho toàn bộ lệnh.
- `src/App.tsx` xóa lựa chọn tạm của hàng đợi thiết kế khi rời trang soạn. Nháp đã lưu vẫn ở SQL. `production/QuickComposer.tsx` chia nhóm thông tin và tách rõ lưu nháp với gửi thợ. `Reports.tsx` cập nhật bộ lọc, số liệu và biểu đồ. Kiểm thử mới trong `tests/e2e/phase-02b.spec.ts`.
- Không đổi máy chủ, quyền, API, cơ sở dữ liệu hay migration. Đã chạy schema 001–008 trên MariaDB thử riêng. Môi trường Cloud dùng Node 22.22.2, npm 10.9.7, MariaDB 11.4.14 và Chromium. Xem [TEST_REPORT](TEST_REPORT.md) để biết kết quả và giới hạn.

Khi tiếp nhận trên PC, chạy `git fetch origin`, `git status --short` và kiểm tra nhánh trước khi chuyển sang `codex/modern-workshop-ui`. Chạy `npm ci` để có phông chữ mới. Giữ cấu hình riêng trên PC. Làm theo README cho cơ sở dữ liệu cục bộ rồi chạy `npm run dev`. Kiểm tra `#home`, `#production`, `#production/new` và `#reports` với từng vai trò. Nghiệm thu điện thoại thật, R2 và hosting vẫn cần môi trường riêng. Phase 05 chưa triển khai.

---

# Bàn giao PC / Cloud — Phase 04

PC, 27/11/2026. Nhánh **codex/phase-04-parity-cleanup**, base Phase 03 **aacd3fb329a8f0828df6a3b71316b33746968310**. Checkpoint code đã push và kiểm thử: **7a8750a6009a977a0b74c5779e37b255db46fdbf**. Commit bàn giao chỉ sửa tài liệu, tham chiếu SHA code đi trước này. PC là writer duy nhất, không dùng agent song song; giải phóng ownership sau commit bàn giao. Không merge main/PR, không sửa repo Firebase gốc/Thờ Phượng Pro, không deploy.

Chủ dự án giao phần tiếp theo sau Phase 03; nhiệm vụ này triển khai Phase 04. Lựa chọn **chưa có R2 dev — làm và kiểm thử cục bộ, ghi rõ bước R2 còn chờ** tiếp tục có hiệu lực. Phần triển khai/parity đã xác định hoàn tất; các chính sách nghiệp vụ còn mở và nghiệm thu bên ngoài chưa được gắn PASS. Phase 05 deployment cần cho phép riêng.

## Đã hoàn thành

- Báo cáo SQL thực theo ngày tạo UTC+7, lọc thợ/giấy/trạng thái, không nhân đôi theo sản phẩm/bình bài. Tách tờ dự kiến, thực in, hỏng, giá trị 0 và chưa ghi nhận. Recharts/bảng chi tiết, CSV tối đa 2.000 dòng có bảo vệ công thức; không suy ra tiền hoặc số túi từ số tờ.
- Developer sửa quyền vai trò/cá nhân trong giới hạn vai trò và đối tượng hiện có; cá nhân ưu tiên vai trò, đổi quyền thu hồi phiên bị ảnh hưởng. Phân hệ có kiểm tra phụ thuộc, dừng lệnh ghi trực tiếp nhưng giữ lịch sử và đối soát của quy trình lõi; sản xuất/gia công luôn bật. API chặn biến thể URL và thay đổi khẩn qua trường mặc định bị bỏ trống.
- Avatar xác minh qua registry riêng tư, FK đúng người, proxy no-store, quyền quản lý nhân viên và kiểm tra tham chiếu khi dọn ảnh. Hướng dẫn sử dụng trong menu cho tám vai trò. Phản hồi hết phiên đến muộn không xóa phiên đăng nhập mới.
- Gỡ 211 file Firebase tham khảo và tooling riêng; giữ nguồn gốc/tree Git bất biến và bảng kiểm thử thay thế. `test:regression` là lệnh chính; `test:legacy` chỉ là alias SQL. Demo/giả vai trò, purge lệnh và localStorage làm nguồn dữ liệu được loại bỏ rõ trong matrix.
- Files chính: migration 008; server/routes/{access,reports,users,private-operations}.ts; server/services/access.ts; storage/registry.ts; shared/{access,reports,submission-lock}; frontend Reports/AccessSettings/UserGuide/Avatar/Profile; AuthContext/api; regression/API/Playwright, runtime/restart và CI. [PHASE_04_PARITY.md](PHASE_04_PARITY.md) ghi hợp đồng và giới hạn.

## Migrations và môi trường

001–007 giữ nguyên checksum; **008_access_profiles.sql** thêm AVATAR, users.avatar_registry_id FK, policy versioned và index báo cáo. Dev/test đã áp dụng; dev chạy lại no-op. Không quan sát thấy DDL lỗi hoặc checkpoint dang dở. Fresh 001–008 và nâng cấp 001/002 → 008 đã chạy concurrent/rerun trên instance Windows mới riêng.

Windows Node **22.22.2**, npm **10.9.7**, MariaDB **11.4.9** riêng tại loopback **3307**, pool có giới hạn. `.env`, DB, tài khoản, khóa và tệp thật không ở Git và không tự tồn tại ở Cloud. App dev đang chạy bằng phiên terminal được quản lý tại **http://localhost:4100**, ready 200; setup đã đóng (`initialized=true`, `setupEnabled=false`). Tài khoản/mật khẩu dev cũ được giữ nguyên. `.local/app-process.json` ghi PID/phiên cục bộ; kiểm tra ownership thực trước khi dừng.

## Kiểm thử và CI

Chi tiết lệnh/kết quả/exit: [PHASE_04_TEST_REPORT.md](PHASE_04_TEST_REPORT.md), index [TEST_REPORT.md](TEST_REPORT.md). Local: npm ci/typecheck/lint/build/runtime exit 0; unit 7/7, regression 2/2; real MariaDB API 54/54, focused final Phase 04 8/8; 19 luồng browser cũ đã qua, Phase 04 final 5/5. Lượt full trước sửa fixture interception SW có exit 1 (22 pass, một fixture timeout, một skip); đã sửa fixture và chạy lại Phase 04. 36 PNG mới, sáu viewport/hai theme, sáu axe scan; đã xem ảnh thực. Artifacts được ignore.

Restart MariaDB thật giữ nguyên hash cả 54 bảng, gồm avatar/policy/session: `58bff2a359b50dc6dc6f42387332e14e71cd999be8ea43fb2e97bbce02d2a56d`. Restart hai tiến trình Node compiled giữ policy và dữ liệu nghiệp vụ/fulfillment/registry/job/thông báo. Gitleaks staged và diff check exit 0, không phát hiện secret. Cảnh báo không chặn: vendor chunk, Zod annotation, ESLint dependency deprecated và màu Playwright.

CI [45973108251](https://github.com/litequang/indongduongSQL/actions/runs/45973108251) **completed / success** tại đúng SHA `7a8750a6009a977a0b74c5779e37b255db46fdbf`, xác nhận qua GitHub API. Tất cả bước, gồm API MariaDB thật, compiled restart và bộ Playwright đầy đủ, đều success. Commit bàn giao tài liệu không đổi code đã kiểm thử.

## AI tiếp theo

Fetch, kiểm tra status/upstream/history và đọc PROJECT_STATUS, HANDOFF, DECISIONS, FEATURE_PARITY_MATRIX, PHASE_04_PARITY trước sửa. Dùng nhánh/worktree riêng cho nhiệm vụ mới; không assume DB/env PC có ở Cloud. Reference cuối: `9231886:legacy/firebase`, tree `4c5333b6bf1311a5b6ae513ffb3b9847f7843470`; xem bằng `git show`, không đưa lại vào runtime.

```powershell
git fetch origin
git status --short
git log -5 --oneline
npm ci
npm run db:migrate
npm run typecheck
npm run lint
npm test
npm run test:regression
$env:ALLOW_TEST_DATABASE='1'
npm run test:integration
npm run build
npm run check:runtime
npm run test:restart
npm run test:e2e
```

Các suite đổi dữ liệu phải chạy tuần tự trên cùng DB test riêng. Không reset DB dev hoặc sửa tài khoản chủ dự án. `.local` là bằng chứng cục bộ bị ignore, không phải công cụ Cloud bắt buộc. Dừng dev server của đúng dự án nếu npm ci bị khóa DLL native trên Windows.

Nếu được cấp bucket dev mới qua môi trường riêng và được giao nghiệm thu: theo PRIVATE_OPERATIONS, dùng primary/backup riêng và `ALLOW_R2_DEV_SMOKE=1 npm run test:r2-dev`, kiểm tra UI upload/backup/verify/restore; không dùng production. R2 thật, Android/iOS/tablet/PWA/âm thanh, Hawk Host/Passenger/native sharp và backup/restore MariaDB vận hành vẫn **LOCAL_VALIDATION_REQUIRED**. Không có deployment trong nhiệm vụ này.

Giữ chờ quyết định chủ dự án: nguồn vật lý sản phẩm không qua in; đối soát REPRINT gốc/bị loại/thay thế; hàng trả hỏng/giữ chờ; điện thoại chung của khách; retention import, notification/change events và backup. Không tự tạo stock movement hoặc purge lịch sử. [PHASE_04_HANDOFF.md](PHASE_04_HANDOFF.md) là điểm bắt đầu sau Phase 04.
