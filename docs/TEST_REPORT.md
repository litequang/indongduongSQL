# Cloud · PWA, Release và vận hành

Kế thừa 755af3a. Kiểm tra thêm version metadata, kích hoạt worker an toàn, giới hạn cache, manifest/checksum ZIP, quyền truy cập và thống kê vận hành. CI branch sẽ chạy MariaDB/HTTP, Chromium và kiểm tra gói; CI main sẽ xác minh và phát hành ZIP riêng. Chưa tuyên bố PASS toàn bộ CI hoặc deploy hosting.

Local Node 22.22.2/npm10: typecheck, lint, 32/32 unit/regression, build, check:runtime, ZIP pack đều PASS. JS startup 473,821 byte raw / 149,390 byte gzip (base 813,921 / 243,873); precache 844,611 byte (base 1,556,904). Chưa đo host thật. ZIP Release chính thức sẽ được build và phát hành sau CI main xanh.

---

# Cloud · Tối ưu HawkHost (9c759af)

Local Node 22.22.2/npm 10.9.7: TypeScript PASS, ESLint PASS, 23/23 unit/regression PASS (node --import tsx --test), production build và check:runtime PASS. Kiểm thử query counter xác nhận 6 SELECT/trang 20 lệnh thay 82 và 1 SELECT thống kê; thumbnail có kiểm thử hash/giới hạn/kích thước/cache; sync có 3 unit test. Đã bổ sung test HTTP MariaDB và E2E browser cho các luồng thay đổi. CI 51508034626 PASS: 19/19 unit, 4/4 regression, 58/58 MariaDB/API, 8/8 restart, 29/29 Chromium. ZIP 20261224.111943 · 8a1bff; không đổi migration, không đo latency trên host thật.

Sửa lỗi đăng nhập: giữ nguyên query phiên được UI theo dõi và xóa cache dữ liệu tài khoản cũ. CI trước dừng sau bước đăng nhập; unit test hồi quy xác nhận UI nhận phiên ngay, không phụ thuộc polling.

CI lần 2 đã vượt qua 25/29 Playwright, nhưng đổi mật khẩu còn dùng query clear cũ. Đã gom đổi mật khẩu, thu hồi phiên trên mọi thiết bị và logout về hàm endSession, bổ sung kiểm thử revoke-all. CI lần 3 (51508034626) đã PASS 29/29 Playwright, bao gồm đổi mật khẩu, revoke-all, và WCAG Dark Mode.

---

# Cloud · Build version (d470fe3)

Node 24.24.0/npm 11.21.3 trên Cloud (khác phiên bản chuẩn CI); npm ci PASS với cache /tmp; typecheck PASS, lint PASS, unit 9/9 PASS và regression 4/4 PASS qua node --import tsx --test (tsx CLI IPC bị chặn). Hai lần npm run build và npm run check:runtime PASS; phiên bản khác nhau, ZIP phiên bản 20261224.102248 · d7434a. Gói xác thực ID trong HTML/JS/JSON. Chromium không khởi động do thiếu binary, DB MariaDB/Playwright/hosting chưa xác minh. CI Node 22/MariaDB còn chờ.

---

# Cloud · Đồng bộ màu ra lệnh in nhanh

`codex/quick-print-colors` · `9c5ed50dde56f5208ba17588c1c2f31bdc0b9f98`

Linux, Node 22.22.2, npm 10.9.7. Mã thoát 0 cho npm ci, npm run build, npm run check:runtime, npm run typecheck, npm run lint, npm test (7), npm run test:regression (4), node scripts/package-hawkhost.mjs và unzip -t. Kiểm tra riêng QuickComposer bằng Playwright Chromium với dữ liệu giả lập và CSS đã build đạt 20 tổ hợp (390 và 1366 px, sáng và tối, 5 màu xưởng). Đã kiểm tra màu nút gửi, viền chọn ảnh, viền khi nhập, nền tiêu đề và tràn ngang. SKIP integration MariaDB, migration, E2E gửi lệnh và check:host. Thiết bị và hosting thật còn LOCAL_VALIDATION_REQUIRED.

---

# Cloud · Tùy chỉnh lệnh in gọn hơn

`codex/compact-print-details` · `f4fbe977450b7bbfb0a6e84f9584ba5f8228a1a8`

Cloud Linux Node 22.22.2, npm 10.9.7, MariaDB 11.4.14, migration 001–009, dữ liệu thử. Mã thoát 0 cho npm run build, check:runtime, typecheck, lint, npm test (7), npm run test:regression (4), E2E_HOST_IMAGES=1 npm run test:e2e -- phase-02b.spec.ts lọc quick composer và designer prepares (2). Chromium đo hai hàng tại 1024 và 1366 px, bốn hàng tại 768 px, sáu hàng tại 360 và 390 px. Không tràn ngang. Đã thử bật các mục in lại, khẩn, sản phẩm và bình bài cùng lúc. ZIP đạt unzip -t và npm run check:host. SHA256 5c3ae273c44c9b9da63d940fd1cb2b8f62c35f599fc1a3368933a44777ea193e. Chưa chạy toàn bộ integration và E2E. Thiết bị, HawkHost và R2 thật còn LOCAL_VALIDATION_REQUIRED.

---

# Cloud · Ra lệnh in nhanh

`codex/quick-print` · `8a64cccfe46b2fb132c8f42b9eccd6badd06ba6c`

Cloud Linux, Node 22.22.2, npm 10.9.7, MariaDB 11.4.14, migration 001–009, dữ liệu thử. Mã thoát 0 cho npm run build, check:runtime, typecheck, lint, npm test (7), npm run test:regression (4). Chromium đạt 3 trên 3, mã thoát 0 với E2E_HOST_IMAGES=1 npm run test:e2e -- phase-02b.spec.ts lọc quick composer, designer prepares, lost dispatch. Kiểm tra dán ảnh, nhập nhanh, sửa tay, Enter, tải lại, lệnh từ hàng đợi và khôi phục sau mất phản hồi. Đã kiểm tra chiều rộng 360, 768, 1024, 1366 px trong lúc phát triển. ZIP đạt unzip -t và npm run check:host, SHA256 841ac79cfed48580ecfaf58aa3e4e5276d070135e0ef5bc7984096410c4b6458. Không chạy lại toàn bộ integration và E2E. Thiết bị, HawkHost và R2 thật còn LOCAL_VALIDATION_REQUIRED.

---

# Cloud · Lưu ảnh cùng bản ghi trên hosting

`codex/host-image-save` · `72dae5df53d59ed7a15a83cdefe9813dba2b1672`

Cloud Linux, Node 22.22.2, npm 10.9.7, MariaDB 11.4.14, migration 001–009, dữ liệu thử. Mã thoát 0 cho npm run typecheck (sau khi xóa import trùng), lint, build, check:runtime, npm test (7), npm run test:regression (2), npm run test:integration (56, gồm ảnh in bù). Bản dist cũ bỏ qua ảnh khi lưu trực tiếp. Sau build với E2E_HOST_IMAGES=1 npm run test:e2e phase-03 và phase-04 lọc theo ảnh, ba ca đạt gồm mẫu và hai ca avatar (trạng thái tắt, lỗi 503 giả lập, thử lại và F5). Chromium đóng trước ca lệnh nên lượt chung trả 1. Chạy riêng production, recovers và device quota đều trả 0. Đưa hai ca lưu trực tiếp của phase-03 sau bài sao lưu để giữ số lượng ảnh thử. Chưa chạy toàn bộ Playwright. Gói giải nén đạt unzip -t, npm run check:host và thử API production ghi, đọc, từ chối khách, xóa ảnh trên ổ riêng. SHA256 7c6ab1117f472e0f173c83458390e511266177d720444e9f4c1719b257909a84. HawkHost, thiết bị và R2 thật còn LOCAL_VALIDATION_REQUIRED.

---

# Cloud · Ảnh riêng trên hosting

`codex/hawkhost-images` · `7b83285a39adc90e2b5b0cdc084b33cf2f4ddb39`

Linux Node 22.22.2, MariaDB 11.4.14, synthetic data only. npm run typecheck, lint (after fixing a test syntax error), build, check:runtime passed. An initial ZIP smoke found an owner preview denial on an unsaved design. Fixed owner-only preview authorization and rebuilt server. Final tsx --test --test-concurrency=1 tests/integration/phase-03.test.ts tests/integration/phase-04.test.ts passed 18/18. Extracted ZIP passed npm run check:host, production-mode authenticated upload, byte comparison, unauthenticated denial and deletion. GitHub ZIP verified, SHA256 cbeaf871e7b24c99b0a624979aff02b53a45226ed757567f3d399f84a1202ed7. Full browser suite not run locally. R2 simulated, live R2 and host remain LOCAL_VALIDATION_REQUIRED.

---

# Hawk Host build · Cloud

Code `623a97039191da1f4900b669345f3b643bbdee5c` on `codex/workshop-hawkhost`. Linux, Node 22.22.2, npm 10.9.7 and MariaDB 11.4.14. Synthetic dev/test DBs only.

- Local exit 0 for npm ci, typecheck, lint, build, check:runtime, npm test (7), test:regression (2), test:integration (55), test:restart and focused Chromium `npm run test:e2e -- phase-02c.spec.ts -g 'real multi-product'` (1/1). The first integrated run still expected an empty inventory after introducing a mandatory inspection. Updated the assertion to require exactly the original 380 accepted bags and no replacement before inspection. The initial draft of 009 failed in the isolated dev DB at statement six. Inspected five completed DDL statements and checksum, corrected the generated unique slot and completed the last statement on dev. The test database ran the corrected script. Rerun confirmed no pending schema changes.
- Extracted ZIP, npm ci --omit=dev --include=optional, production mode. Short setup secret no longer blocks the migration CLI. Host check rejected that weak setting and passed with no bootstrap secret. GET /, /api/ready, /api/health returned 200. Private build file returned 404. ZIP SHA-256 `67ade4e525fa7ef040c9995f3943e6c073959e9d31882f5503e459e77b859dd8`.
- [Full CI](https://github.com/litequang/indongduongSQL/actions/runs/50426286488) in progress at handoff. New case coverage is primarily API/DB. Browser acceptance on customer devices, live image storage, host account and reported 503 remain unverified. No deployment performed.

---

# Workshop UI verification · Cloud

Branch `codex/modern-workshop-ui` from `35edbb2`. UI implementation `497ad19495bee054436e6532ed869f2e7d7143f4`, accessible name for the collapsed home link at `53bc682`, keyboard-scrollable report tables at `ebf53c2`, and the narrow design dialog fix at `28d3672bf92d20ae3b1f0740f92001dabb4361eb`. Linux, Node 22.22.2, npm 10.9.7, local MariaDB 11.4.14, Playwright Chromium. Only synthetic records and dedicated dev/test databases were used.

- Local exit 0 for `npm ci` on the inherited lock, installing the pinned Inter package, `npm run db:migrate` (001–008), `npm run typecheck`, `npm run lint`, `npm test` (7/7), `npm run test:regression` (2/2), `npm run test:integration` (54/54), `npm run build`, `npm run check:runtime` and `npm run test:restart`. The build reports existing vendor chunk size and Zod annotation warnings.
- The initial local full browser run was interrupted (130) after the first Foundation flow passed to rebuild with the latest composer and report changes. `npm run test:e2e -- phase-02b.spec.ts --grep-invert 'six viewports'` then passed 6/6 (0), including the new printer dashboard filter and assigned-order check. The extended designer scenario was rerun after clearing the one-use queue selection on navigation. `npm run test:e2e -- phase-02b.spec.ts -g 'designer prepares'` passed 1/1 (0).
- A separate Playwright pass exercised login, home, production list, new order, reports and users at widths 360, 390, 768, 1024, 1366, 1440 and 1920 in light and dark mode. All 84 checks had zero document overflow. Reviewed desktop and mobile captures. Synthetic screenshots are excluded from Git.
- Axe WCAG A/AA checks at 1366 covered home, production list, new order and reports in both themes. The tablet check caught an unnamed home link when branding collapsed. After the label fix, both tablet themes passed at 768. The phone check also identified three scrollable report groups that could not be focused. All four report regions now accept keyboard focus and reference their headings. After retrying when the dev login window reset and selecting the visible mobile rows, the same four pages passed at 390 in both themes. All final axe checks returned zero violations on the tested pages.
- The first three CI runs found horizontal overflow inside the design dialog at 360 px. A local Playwright reproduction measured 375 px of scrollable width in a 358 px dialog. Allowing the upload grid track and file picker to shrink brought both to 358 px. A second local pass over add customer, import, sale and design dialogs at 360, 390, 768, 1024, 1366 and 1920 passed 24/24 (exit 0). The production build passed again (exit 0). The original check `npm run test:e2e -- phase-02a.spec.ts -g 'real workspaces and forms fit'` passed 1/1 (0) in both themes across all six widths without changing test expectations.
- One intermediate run at `53bc682` also flagged dark home contrast in the header. The following run passed that assertion. Eight more local axe scans alternating light and dark across reloads at 1366 × 2400 found no violations (exit 0).
- Local `npm run test:e2e -- foundation.spec.ts` passed the first two tests, including the responsive matrix. The Chromium process exited with SIGSEGV while creating a context for the settings test (runner exit 1, last test skipped). A fresh Chromium run with `npm run test:e2e -- foundation.spec.ts --grep-invert 'six viewports'` passed 3/3 (exit 0), including settings concurrency, cache isolation, contrast, labels and error recovery.
- [GitHub Actions 50264244271](https://github.com/litequang/indongduongSQL/actions/runs/50264244271) completed successfully at `28d3672bf92d20ae3b1f0740f92001dabb4361eb`. Clean install, typecheck, lint, unit 7/7, regression 2/2, real MariaDB/API 54/54, build, runtime, restart, Chromium 25/25 (including responsive forms and WCAG) and browser evidence upload passed. The following commit updates documentation only.
- Physical devices, live R2 and deployment remain LOCAL_VALIDATION_REQUIRED. No hosting release was performed.

---

# Test evidence index

- [Phase 04 PC verification](PHASE_04_TEST_REPORT.md): reports/CSV, role/user controls/features, avatar lifecycle, 54/54 real MariaDB/API plus final focused 8/8, final Phase 04 browser 5/5, inherited browser flows, fresh/upgrade 001–008, all-54-table MariaDB restart, compiled process/policy persistence, source retirement and secret/runtime checks. [CI 45973108251](https://github.com/litequang/indongduongSQL/actions/runs/45973108251) completed success at code `7a8750a6009a977a0b74c5779e37b255db46fdbf`, including the full Playwright suite. The following handoff changes documentation only. Live R2, devices and hosting remain pending.

- [Phase 03 PC verification](PHASE_03_TEST_REPORT.md): 02C acceptance on Windows, migration 007 fresh/upgrade/concurrency, real MariaDB/API, actual image bytes and local S3 protocol, device Blob/F5/logout, image backup/verify/missing-only restore and recipient notifications. Dedicated live R2 remains LOCAL_VALIDATION_REQUIRED by the owner's explicit local-testing choice.

  [Phase 03 CI 45964530282](https://github.com/litequang/indongduongSQL/actions/runs/45964530282) completed success at immutable code `9231886544ec92415e7d9b8dce36f070a76c2489`: API 46/46, Playwright 19/19, unit/legacy/build/runtime/restart and evidence upload. The following handoff is documentation only.

- [Phase 02C Cloud verification](PHASE_02C_TEST_REPORT.md) records migration 006, API/MariaDB, Chromium and CI for fulfillment.

- [Source baseline](BASELINE_TEST_REPORT.md): source build/typecheck pass, 5/6 local groups pass; obsolete manager-dispatch assertion fails; emulator suites not run.
- [SQL/API/MariaDB/security](PHASE_01_TEST_REPORT.md): real MariaDB 11.4.9, migration rerun/failure/concurrency, 13/13 integration, 4/4 unit, preserved 5/5 local groups, build/typecheck/lint/runtime checks, real compiled Node-process restart and clean npm ci.
- [Browser/responsive/themes/PWA](UI_RESPONSIVE_TEST_REPORT.md): 4/4 Playwright suites, six viewports × two themes, 90 PNGs, actual UI workflows/second contexts, axe scans, private-cache exclusion and error/retry check.
- [Phase 02A verification](PHASE_02A_TEST_REPORT.md): Cloud, business API/MariaDB, CSV/XLSX browser flows, responsive matrix and current branch CI.
- [Phase 02A PC acceptance](PHASE_02A_PC_ACCEPTANCE.md): Windows takeover, real MariaDB upgrade, Foundation/02A regression and actual screenshot inspection.
- [Phase 02B PC verification](PHASE_02B_TEST_REPORT.md): real production API/allocation concurrency, 001–005 fresh/upgrade migrations, graceful MariaDB restart, compiled-process persistence, 30/30 integration and 14/14 browser suites across six viewports/two themes. Includes the explicit legacy FAIL and future SKIP/device boundaries.
- Historical Phase 01 CI ran .github/workflows/ci.yml. [Remote run 45783512151](https://github.com/litequang/indongduongSQL/actions/runs/45783512151) completed success on Ubuntu with real MariaDB 11.4.9. It verifies de88c618 (code 71a78ff plus documentation), including the compiled-process restart check. Documentation-only pushes skip CI. PRs and code pushes run the complete pipeline.

All listed local checks passed with exit 0 unless explicitly labeled baseline FAIL or SKIP. No unexecuted check is PASS. Live R2, actual Hawk Host account and physical devices are LOCAL_VALIDATION_REQUIRED. No production credentials/data were used or committed. Screenshots/traces/logs remain ignored local or short-lived CI artifacts with synthetic data only.
