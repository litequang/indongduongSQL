# Phát hành bản HawkHost qua GitHub Release

Vào trang **Actions** của dự án và mở workflow **SQL Foundation through Phase 04 CI**. Khi có thay đổi mã đưa lên nhánh `main`, workflow kiểm tra typecheck, lint, unit/regression, MariaDB (dữ liệu thử), build, kiểm tra runtime, restart và Playwright. Chỉ sau khi tất cả bước kiểm thử này đạt, workflow mới đóng gói **chính bản build đã kiểm thử** thành ZIP. Không build lần thứ hai trong job phát hành.

- Job kiểm thử chỉ đọc repo. Job phát hành riêng có quyền ghi nội dung/release, chỉ chạy với bản `main` đạt kiểm thử. Branch khác và pull request chỉ kiểm thử, không phát hành.
- ZIP được chuyển tạm bằng Actions cache riêng theo run/attempt/commit; không dùng quota Actions artifact cho ZIP. Cache miss hoặc sai SHA-256 thì dừng phát hành. Evidence trình duyệt chỉ tải lên khi CI thất bại (lưu 2 ngày, hết quota không ảnh hưởng kết quả kiểm thử).
- ZIP mang tên `indongduongSQL-hawkhost-vYYYYMMDD.HHMMSS-xxxxxx.zip` và file checksum tương ứng. Mã giờ Việt Nam cùng 6 ký tự cuối build ID trùng giao diện đăng nhập/chân trang. Release tag có thêm mã run và attempt để không ghi đè bản phát hành cũ.
- `dist/version.json` và `release-manifest.json` có SHA đầy đủ của source, version, build ID; manifest ghi kích thước và SHA-256 từng file. Chỉ phát hành khi trùng commit của CI và kiểm tra lại chính xác archive chuyển từ job build.
- Giải nén ZIP để nâng cấp theo [CAI_HAWKHOST.md](CAI_HAWKHOST.md). Không tải GitHub source archive thay cho ZIP cài đặt; không tải lên secrets, DB, ảnh thật hoặc file `.env`. Release không tự động deploy lên HawkHost.

Tải bản mới nhất tại **[Releases/latest](https://github.com/litequang/indongduongSQL/releases/latest)**. Nếu nhánh `main` đã chuyển sang commit khác lúc job phát hành bắt đầu, job bỏ qua bản bị thay thế để tránh làm Latest quay về bản cũ. Có thể chạy workflow thủ công trên `main` (Actions → Run workflow) để kiểm thử lại toàn bộ và phát hành đúng commit hiện tại, ví dụ sau thay đổi tài liệu hướng dẫn hoặc cache miss. Chạy workflow thủ công trên branch khác không phát hành.

## Đóng gói trên máy phát triển (không phát hành)

```sh
npm ci
npm run build
npm run check:runtime
node scripts/package-hawkhost.mjs
```

Lệnh đóng gói kiểm tra Git SHA của metadata trùng checkout hiện tại (nếu có Git), xác minh version.json trùng HTML và JS, liệt kê file cho phép, từ chối symlink/asset lạ và kiểm tra nội dung ZIP sau khi nén. Bản build từ source archive không có Git vẫn có version cục bộ, nhưng **không đủ điều kiện xuất bản GitHub Release**. Tên ZIP phiên bản và tên tương thích `build/indongduongSQL-hawkhost.zip` được tạo cùng nội dung.
