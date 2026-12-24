# PWA · Phát hành · Vận hành

Lazy workspace và cập nhật chủ động sau lưu; dữ liệu riêng vẫn network-only. GitHub Release tự đóng ZIP đúng build từ CI xanh trên main. Developer có bảng chỉ số thật, theo yêu cầu. Có hướng dẫn sao lưu MariaDB + ảnh và đề xuất lưu lịch sử; chưa tự động backup/restore/purge. Không sửa nghiệp vụ hoặc schema.

---

# Performance optimization

SQL danh sách lệnh giữ dữ liệu DTO, phân quyền và thứ tự; API thống kê một lần; đồng bộ giảm request nền, giữ phiên và change feed. Ảnh thumbnail riêng, WebP <=100 KiB, ảnh gốc tải ở chi tiết. WCAG dark mode vẫn được kiểm tra. Không chuyển đổi dữ liệu hay thêm workflow.

---

# Build version

Hiển thị phiên bản frontend theo ngày/giờ Việt Nam, ID riêng mỗi build, kèm metadata máy chủ không cache và ZIP cùng ID. Đã kiểm tra hai lần build và gói; nghiệm thu browser/hosting còn chờ.

---

# Cloud · Đồng bộ màu ra lệnh in nhanh

`codex/quick-print-colors` · `9c5ed50dde56f5208ba17588c1c2f31bdc0b9f98`

Khung soạn dùng nền và viền chung. Màu nút gửi, viền chọn ảnh và tiêu điểm theo màu xưởng. Cảnh báo Lệnh khẩn hiển thị riêng trong cả hai chế độ.

---

# Cloud · Tùy chỉnh lệnh in gọn hơn

`codex/compact-print-details` · `f4fbe977450b7bbfb0a6e84f9584ba5f8228a1a8`

Tùy chỉnh có hai hàng chính trên máy tính, mỗi hàng sáu nhóm. Rộng và dài cùng một nhóm khổ giấy. Ghi chú lệnh tự mở rộng khi nhập. Lệnh khẩn, in lại, in bổ sung, sản phẩm và bình bài chỉ thêm trường khi cần.

---

# Cloud · Ra lệnh in nhanh

`codex/quick-print` · `8a64cccfe46b2fb132c8f42b9eccd6badd06ba6c`

Ra lệnh từ nội dung hoặc hướng dẫn trong hàng đợi thiết kế. Tự nhận số tờ, giấy, định lượng, khổ, màu, kẽm, @thợ, Sapo và nhãn. Thông số có thể bấm để sửa. Cho phép chọn hoặc dán ảnh, ghép sản phẩm và thêm ghi chú gia công. Enter lưu nháp, Shift + Enter xuống dòng, gửi thợ bằng nút riêng. Số túi và phân bổ của đơn bán không suy ra từ số tờ.

---

# Cloud · Lưu ảnh cùng bản ghi trên hosting

`codex/host-image-save` · `72dae5df53d59ed7a15a83cdefe9813dba2b1672`

Ảnh mới trong UserProfileModal, Designs, QuickComposer và Workshop được xác minh khi lưu, dùng chung yêu cầu nếu đang tải. Kết quả kiểm tra trạng thái kho chỉ dùng để hiển thị. Ảnh khôi phục từ thiết bị cần bấm Tải và xác minh ảnh. Đã kiểm tra avatar, mẫu và lệnh bằng Chromium, in bù qua HTTP và MariaDB. Sao lưu sang bucket dự phòng và chuyển kho vẫn cần R2.

---

# Cloud · Ảnh riêng trên hosting

`codex/hawkhost-images` · `7b83285a39adc90e2b5b0cdc084b33cf2f4ddb39`

Storage update supersedes the R2-only description below. Private local primary, protected previews, host-to-R2 transfer, verification and restart persistence tested. Backup jobs still require a separate backup bucket.

---

# Workshop update · 623a970

Migration 009 supersedes historical NON_PRINTING_SOURCE_POLICY_PENDING and REPLACEMENT_ACCEPTANCE_PENDING below. Direct lots, partial intake, customer materials, standalone stock transfer, explicit demand increase, quarantine, approved reprints, repeated failure handling, cost notes and exact whole-order checks are implemented. External R2, real devices, carrier integration and damaged return settlement remain separate.

---

# Feature parity matrix

Canonical scope inventory through Phase 04. Defined SQL workflows and source options are implemented or explicitly retired below; unresolved owner policies and external acceptance remain visible. Live R2 acceptance is LOCAL_VALIDATION_REQUIRED (owner has no dev bucket). UI visibility is never backend authorization. The retired Firebase reference is preserved at immutable history in SOURCE_PROVENANCE.md.

| Feature / source owner               | Required invariant                                                                                          | SQL phase | Status                                                    |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------- | --------- | --------------------------------------------------------- |
| Workshop UI refresh | Role-aware shortcuts, assignment-scoped status filters, current orders, distinct sheet and product units, light/dark responsive reports | Post-04 | Implemented on codex/modern-workshop-ui. See TEST_REPORT.md for validation. |
| Login/AuthContext, LoginModal        | Server identity, no PIN fallback or token localStorage                                                      | 01        | CORE_VERIFIED                                             |
| First run / BootstrapFirstRun        | One Developer; secret; race-safe; never anonymous takeover                                                  | 01        | CORE_VERIFIED                                             |
| Staff / provisioning service         | 8 roles; Admin cannot administer Admin/Developer                                                            | 01        | CORE_VERIFIED                                             |
| Profile/password/session             | Self fields only; revoke sessions on sensitive changes                                                      | 01        | CORE_VERIFIED                                             |
| Settings / ConfigContext             | Authorized writes, explicit remote errors and concurrency                                                   | 01        | CORE_VERIFIED                                             |
| Permissions / rules + workflowAuth   | Backend action/object policy; specialist roles remain exact                                                 | 01/02     | IMPLEMENTED_THROUGH_04                                    |
| Custom role/user permission editor   | Do not permit UI permission overrides to bypass workflow authority                                          | 04        | IMPLEMENTED_WITH_ROLE_CEILINGS                            |
| Feature switches / featureService    | Core production/finishing stay enabled; dependencies validated; paused writes retain history                | 04        | IMPLEMENTED                                               |
| Private avatars                      | Verified exact-user registry, staff hierarchy, proxy and orphan reference safety                            | 04        | IMPLEMENTED_LOCAL / LIVE_R2_PENDING                       |
| Customers / customerRepository       | Commercial writes, active identity dedup, soft delete, history, audit                                       | 02A       | IMPLEMENTED                                               |
| CSV/XLSX / customer-import           | Normalize, preview, skip or explicit update, actor-scoped job and row results                               | 02A       | IMPLEMENTED                                               |
| Sales orders / salesOrderRepository  | Draft, confirm, cancel and audit. Privileged reopen requires a delivered/completed order                    | 02A/02C   | IMPLEMENTED_WITH_FULFILLMENT                              |
| Sales products                       | BAG quantity, stable item UUIDs, explicit production and finishing requirements                             | 02A/02C   | IMPLEMENTED / NON_PRINTING_SOURCE_POLICY_PENDING          |
| Saved designs                        | Immutable metadata versions, selection and reuse, audit                                                     | 02A       | IMPLEMENTED                                               |
| Design image references              | Private registry ID on the immutable design version                                                         | 03        | IMPLEMENTED_LOCAL / LIVE_R2_PENDING                       |
| Designer queue / QuickOrderComposer  | Technical instruction, priority, paged sources and unique/confident @printer matching                       | 02B       | IMPLEMENTED                                               |
| Drafts / recovery                    | SQL metadata; explicit account/target/slot device File drafts; logout purge                                 | 02B/03    | IMPLEMENTED_LOCAL / PHYSICAL_DEVICE_PENDING               |
| Batch official send                  | Idempotent receipts, max20 independent sends, per-row results                                               | 02B       | IMPLEMENTED                                               |
| Production items/links               | Standalone, split/merge M:N and late links, immutable run history                                           | 02B       | IMPLEMENTED                                               |
| Product allocation                   | Exact BAG quantity; zero TRACE never numeric; capacity and replacement caps                                 | 02B       | IMPLEMENTED                                               |
| Print images/instructions            | Actual decoded bytes, immutable registry linkage, assigned-printer read scope                               | 02B/03    | IMPLEMENTED_LOCAL / LIVE_R2_PENDING                       |
| Plate/new/old/damage/reissue         | Parallel plate state; source action/object authority; history                                               | 02B       | IMPLEMENTED                                               |
| Printer assignment/acceptance        | Assigned business user; safe pre-start reassignment                                                         | 02B       | IMPLEMENTED                                               |
| Revision ACK/start                   | Exact latest revision; pending cancellation blocks start                                                    | 02B       | IMPLEMENTED                                               |
| Print completion                     | Assigned printer; actual sheets and durable PENDING_02C handoffs                                            | 02B/02C   | IMPLEMENTED                                               |
| Reprint/supplemental runs            | New source-linked run; replacement excluded from requested-output totals                                    | 02B       | SUPPLEMENTAL_IMPLEMENTED / REPLACEMENT_ACCEPTANCE_PENDING |
| Cancellation                         | Separate request/assigned-printer response; release only own allocations                                    | 02B       | IMPLEMENTED                                               |
| Production issues                    | Reporter cancels; selected recipients resolve/reassign; nonblocking                                         | 02B       | IMPLEMENTED                                               |
| Urgent flags                         | Order and product metadata, with existing transition policy                                                 | 02A/B/C   | IMPLEMENTED                                               |
| Product finishing / finishing_tasks  | Claim/complete; explicit no-work checkpoint                                                                 | 02C       | IMPLEMENTED                                               |
| Legacy order-level finishing         | Reconcile with product-centric V2 before porting; no parallel legacy flow                                   | 02C       | REPLACED_BY_PRODUCT_WORKFLOW                              |
| Finished goods                       | Aggregate accepted product quantities; exact remaining stock                                                | 02C       | IMPLEMENTED_FOR_ELIGIBLE_OUTPUT                           |
| Warehouse issues                     | Observed issue only; supplemental production decided upstream                                               | 02C       | IMPLEMENTED                                               |
| Dispatch                             | WAREHOUSE exact role; all required sibling products ready                                                   | 02C       | IMPLEMENTED                                               |
| Shipping/ViettelPost settings        | Legal transition graph; sales authority; inspected returns                                                  | 02C       | MANUAL_LOGISTICS_IMPLEMENTED / EXTERNAL_API_DEFERRED      |
| Comments                             | Conversation cannot replace ACK/issues/cancellation                                                         | 02B       | IMPLEMENTED                                               |
| Notifications/sound/voice            | Transactional recipient rows/read state, opt-in sound/speech, no private SW cache                           | 03        | IMPLEMENTED_LOCAL / DEVICE_AUDIO_PENDING                  |
| Audit log                            | Transactional Foundation, business, fulfillment and image administration events                             | 01/02/03  | IMPLEMENTED_THROUGH_04                                    |
| Statistics/reports/export            | Backend authorized datasets; Recharts when real reporting exists                                            | 04        | IMPLEMENTED_SQL_RECHARTS_CSV                              |
| Image uploads/read/delete            | Private R2; 5-minute ticket, full decode, SHA-256, authorized registry                                      | 03        | IMPLEMENTED_LOCAL / LIVE_R2_PENDING                       |
| Provider routing/failover            | Explicit isolated environment/buckets; no implicit alternate provider                                       | 03        | IMPLEMENTED / NO_FALLBACK_BY_DESIGN                       |
| Image backup/coverage/verify/restore | <=500 IDs/job + continuation; one image/request, checksums, missing-only restore                            | 03        | IMPLEMENTED_LOCAL / LIVE_R2_PENDING                       |
| PWA/install/update/offline           | Public shell only; no private API caching                                                                   | 01        | CORE_VERIFIED                                             |
| User guide / deployment guide        | Replace Firebase operations with SQL; preserve workflow content                                             | 01/04     | SQL_SETUP_AND_IN_APP_BUSINESS_GUIDE                       |
| Order deletion / bulk purge grants   | Official/history preservation; recoverable SQL drafts retained; no purge or ineffective permission switches | 04        | RETIRED_BY_DESIGN                                         |
| Demo/role preview                    | Separate dev environment only; no production mutations                                                      | 04        | DISABLED_IN_SQL                                           |
| UI shell/design tokens/themes        | shadcn/Radix, blue neutral enterprise, responsive 6 viewports                                               | 01        | CORE_VERIFIED                                             |
| PC/Cloud handoff + CI                | One writer/branch, real DB tests, truthful evidence                                                         | 01        | VERIFIED_LOCAL_AND_CI                                     |

Phase 04 adds dependency-validated optional feature write gates, Developer role/user permission controls with session revocation, verified private avatars, real production aggregates/Recharts and bounded formula-safe CSV, plus an in-app user guide. The Firebase source is removed after provenance and replacement regression mapping in PHASE_04_PARITY.md. Defined source parity is implemented; owner-policy and external gates above are not claimed closed. Phase 03 image administration and notification preferences are implemented locally; R2, physical PWA/device/audio and Hawk Host checks remain LOCAL_VALIDATION_REQUIRED. [PRIVATE_OPERATIONS.md](PRIVATE_OPERATIONS.md) owns operations and limits. Test evidence: TEST_REPORT.md.
