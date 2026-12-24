# Cloud · PWA nhẹ, GitHub Release và vận hành

Nhánh codex/pwa-release-ops kế thừa 755af3a. Tách các workspace theo nhu cầu và giảm precache, không tự tải lại khi có bản mới; kiểm tra phiên bản và cập nhật chủ động sau khi lưu, chặn cập nhật khi còn cửa sổ khác. CI chỉ phát hành ZIP chính xác sau toàn bộ kiểm thử trên main; ZIP có phiên bản và manifest SHA-256, không dùng Actions Artifact để lưu bản phát hành. Developer có số liệu API 15 phút, RAM/pool SQL, kho ảnh và lượt VERIFY gần nhất theo yêu cầu. Hướng dẫn sao lưu đồng bộ MariaDB + ảnh, chưa cấu hình backup tự động hoặc xóa dữ liệu theo retention. Không đổi migration hoặc dependency, chưa triển khai HawkHost. [Phát hành](RELEASE_WORKFLOW.md) · [Vận hành](OPERATIONS.md).

---

# Cloud · Tối ưu hiệu năng trên HawkHost

Nhánh codex/optimize-hawkhost, mã 9c759af. Tối ưu danh sách lệnh in từ 82 xuống 6 SELECT cho 20 dòng (kiểm thử đếm truy vấn); dashboard gom thống kê vào một API. Đồng bộ dữ liệu dùng change feed và cursor mới nhất, giữ cập nhật mặc định 4 giây khi hoạt động/8 giây khi rảnh; poll phụ 60 giây. Thư viện mẫu dùng WebP tối đa 512px/100 KiB, cache RAM hữu hạn, tải theo viewport và không sửa ảnh gốc. Sửa tương phản Dark Mode. Không đổi migration 001–009 hoặc phụ thuộc. Build 20261224.111943 · 8a1bff, CI MariaDB và Playwright 29/29 PASS; chưa triển khai hosting.

Sửa lỗi đăng nhập: giữ nguyên query phiên được UI theo dõi và xóa cache dữ liệu tài khoản cũ. CI trước dừng sau bước đăng nhập; unit test hồi quy xác nhận UI nhận phiên ngay, không phụ thuộc polling.

CI lần 2 đã vượt qua 25/29 Playwright, nhưng đổi mật khẩu còn dùng query clear cũ. Đã gom đổi mật khẩu, thu hồi phiên trên mọi thiết bị và logout về hàm endSession, bổ sung kiểm thử revoke-all. CI lần 3 (51508034626) đã PASS 29/29 Playwright, bao gồm đổi mật khẩu, revoke-all, và WCAG Dark Mode.

---

# Cloud · Phiên bản bản build

Checkpoint mã d470fe3, kế thừa codex/quick-print-colors e9db488. Mỗi lần build sinh phiên bản theo giờ Việt Nam và ID riêng; hiển thị trên đăng nhập, chân trang, menu điện thoại; /version.json không lưu cache. ZIP Hawk Host đã cập nhật, phiên bản 20261224.102248 · d7434a. Không thay đổi dữ liệu, API nghiệp vụ, migration hoặc dependency. Chưa triển khai hosting.

---

# Cloud · Đồng bộ màu ra lệnh in nhanh

`codex/quick-print-colors` · `9c5ed50dde56f5208ba17588c1c2f31bdc0b9f98`

Đã đồng bộ màu giao diện Ra lệnh sản xuất siêu tốc với ứng dụng. Giữ nguyên bố cục, logic gửi lệnh và migration 001–009. Chưa triển khai.

---

# Cloud · Tùy chỉnh lệnh in gọn hơn

`codex/compact-print-details` · `f4fbe977450b7bbfb0a6e84f9584ba5f8228a1a8`

Đã gom các ô Tùy chỉnh của lệnh thường thành hai hàng trên máy tính khi khung soạn rộng từ 880 px. Không thay đổi nghiệp vụ, thư viện hoặc migration 001–009. Chưa triển khai lên hosting.

---

# Cloud · Ra lệnh in nhanh

`codex/quick-print` · `8a64cccfe46b2fb132c8f42b9eccd6badd06ba6c`

Đã làm gọn màn hình ra lệnh, nhận thông số khi nhập và giữ giá trị sửa tay. Gói HawkHost nằm trong docs/downloads. Không thay đổi thư viện hoặc migration 001–009. Chưa triển khai lên hosting.

---

# Cloud · Lưu ảnh cùng bản ghi trên hosting

`codex/host-image-save` · `72dae5df53d59ed7a15a83cdefe9813dba2b1672`

Đã sửa lưu ảnh trực tiếp ở hồ sơ, mẫu thiết kế, lệnh sản xuất và yêu cầu in bù khi không dùng R2. Không đổi migration 001–009 hay phụ thuộc. Đã thử với dữ liệu giả lập trên MariaDB và ổ đĩa riêng. Xem TEST_REPORT. HawkHost và R2 thật vẫn cần xác nhận.

---

# Cloud · Ảnh riêng trên hosting

`codex/hawkhost-images` · `7b83285a39adc90e2b5b0cdc084b33cf2f4ddb39`

Mặc định lưu ảnh trên hosting khi chưa có R2. Gói tải mới trong docs/downloads thay gói cũ cùng tên. Chưa triển khai trên tài khoản thật.

---

# Cloud · Tiếp nhận, in bù và gói Hawk Host

Mã nguồn `623a97039191da1f4900b669345f3b643bbdee5c` trên `codex/workshop-hawkhost` kế thừa giao diện mới. Migration 009 và quy trình thay thế đã được triển khai. Xem [bàn giao](HANDOFF.md), [gói cài](downloads/indongduongSQL-hawkhost.zip) và [hướng dẫn](CAI_HAWKHOST.md). Không có thay đổi trên main. Cần xác nhận tình trạng Passenger và lỗi 503 trên máy chủ thực.

---

# Cloud · Workshop interface refresh

Branch `codex/modern-workshop-ui` builds on the SQL Phase 04 handoff `35edbb2`. Tested UI checkpoint `28d3672bf92d20ae3b1f0740f92001dabb4361eb` includes the shared visual system, locally packaged Vietnamese typography, print artwork, navigation, production overview, grouped composer and report UI. No SQL or backend change. See [HANDOFF](HANDOFF.md) and [test evidence](TEST_REPORT.md). Main and deployment remain unchanged.

---

# Project status

PC, 2026-11-27. Branch `codex/phase-04-parity-cleanup` starts at Phase 03 handoff `aacd3fb329a8f0828df6a3b71316b33746968310`, tested inherited code `9231886544ec92415e7d9b8dce36f070a76c2489`. The owner authorized Phase 04 with the next-task request; the earlier explicit local-testing choice while no R2 dev bucket exists remains in force. Phase 00 through local Phase 03 are inherited. Current tested code is **7a8750a6009a977a0b74c5779e37b255db46fdbf**; remote CI and cross-environment evidence are recorded in [HANDOFF.md](HANDOFF.md) by the following documentation checkpoint; [TEST_REPORT.md](TEST_REPORT.md) indexes executed evidence.

## Delivered

- Phase 04: real SQL production reports with Vietnam creation-day filters, separate planned/actual/spoilage sheets, Recharts and safe bounded CSV; no product/image join fanout or invented financial figures.
- Developer role/user permission controls within hard role/object ceilings, effective-permission session revocation, version/audit checks and dependency-validated optional module write gates. Core production/finishing remain enabled and historical reads remain available.
- Verified private user avatars use the image registry/FK/proxy/cleanup lifecycle; an in-app user guide covers actual SQL business workflows. Late responses from an old session cannot erase a new login.
- Retired the 211-file Firebase reference and legacy-only tooling after preserving immutable provenance and mapping replacement SQL regression/API/browser coverage. Runtime and lockfile checks exclude Firebase and the former JSON store. [PHASE_04_PARITY.md](PHASE_04_PARITY.md) records exact semantics, limits and intentional retirements.

- Phase 03 local implementation: owner/target-scoped upload tickets, actual image decoding/normalization, immutable conditional R2 writes, active registry FKs and relationship-authorized no-store downloads. Design versions and production print images can hold verified attachments; official runs are immutable and reassignment revokes former-printer image access.
- Explicit device File drafts recover on reopening the same saved SQL draft, with quota/network errors and logout/session-expiry purge. API/session data remain memory-only and outside service-worker caches.
- Transactional recipient notifications with private read state, pagination, focus/reconnect polling and optional sound/speech UI preferences. No external messaging or browser push service.
- Developer image backup/coverage/verify/missing-only restore jobs, bounded 500-ID groups and one image per request, per-image result review, retry/resume and old unreferenced-image cleanup. Migration 007 follows unchanged 001–006. These image jobs do not replace operational MariaDB backups. [PRIVATE_OPERATIONS.md](PRIVATE_OPERATIONS.md) owns lifecycle/limits.

- Phase 00 and Phase 01 with UI Foundation are inherited from the PC branch.
- Customers have commercial CRUD, soft retirement, indexed duplicate identity, contact and external reference fields, server-side search/filter/sort/page, order history, per-record audit and optimistic versions.
- Customer imports support UTF-8 CSV and XLSX, mapped preview, skip or explicit duplicate updates, bounded resumable jobs, per-row outcomes and persisted actor-scoped history.
- Sales covers multi-item draft creation/editing, commercial confirmation and cancellation, unique codes, per-product requirements and quantities, audit and immutable customer/design snapshots. Admin/Developer reopen requires an eligible downstream status.
- Saved designs have searchable metadata, grid/list views, append-only versions, audit and version reuse in sales. Migration 003 and the incremental invalidation feed serve the four modules.
- Production adds paged Designer queue/technical review, quick text parser and unique printer matching, creator-private recoverable SQL drafts, bounded idempotent batch sends, unique codes and independent/split/merged runs with exact M:N BAG allocations.
- Parallel plate lifecycle, assigned-printer workspace/acceptance, technical revision/ACK/start/complete, urgency, recipient-scoped issues, comments and pre-print cancellation are backend-authoritative. Cancellation retains and releases only its allocations; reassignment removes former-printer access and invalidates its view.
- Print completion records actual/spoilage sheets and explicit pending 02C handoffs. Supplemental/reprint runs retain source history and avoid double-counting requested product output. Official standalone runs can be linked after printing with superseded handoff history and exactly-once design usage. Migrations 004/005 follow unchanged 001–003.

- Phase 02C adds explicit once-only receipt of print handoffs, assigned or claimable product finishing, no-work checkpoints, quantity inspection and stock receipts. Standalone lots use their production source. Positive OUTPUT quantities conserve the original order cap.
- Inventory is lot-based with movement history. WAREHOUSE dispatches all active siblings in one transaction. Sales authority creates and advances shipments by command, records failed delivery and inspects each returned line. Available stock increases only for lines confirmed as restockable.
- Sales progress reports source quantities and real stages through delivery. Delivery completes a whole order. Orders with dispatch history retain their history and the prior force-reopen action is blocked.

## Pending phases and owner decisions

Non-printing products remain commercially confirmed and show the required physical source decision. REPRINT handoffs remain traceable and blocked from acceptance until the owner confirms how to reconcile the original, rejected and replacement quantities. Mixed/damaged/held returns keep the outstanding dispatch open for follow-up. Replacement and reconciliation of those held or lost goods need operating instructions.

Phase 03 code is implemented and tested locally with real MariaDB, real selected/decoded files and isolated object transport. Dedicated R2 primary/backup buckets are unavailable by owner confirmation, so live R2 acceptance remains LOCAL_VALIDATION_REQUIRED; the app fails explicitly when storage is unconfigured. Physical devices/audio and Hawk Host/native sharp support also remain LOCAL_VALIDATION_REQUIRED. Phase 04 defined parity/reference retirement is implemented; this does not close pending owner/external acceptance. Phase 05 deployment requires separate authorization. Shared customer phone identity and import retention remain owner decisions. [FEATURE_PARITY_MATRIX.md](FEATURE_PARITY_MATRIX.md) records detailed coverage.
