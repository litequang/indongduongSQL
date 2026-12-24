# Cài In Đông Dương SQL trên Hawk Host

**Gói cài mới:** truy cập [GitHub Releases](https://github.com/litequang/indongduongSQL/releases/latest) và tải ZIP có số phiên bản trong Assets. Không tải Source code ZIP. File ZIP lịch sử trong docs/downloads là gói cũ; từ quy trình phát hành tự động, Release xanh là nguồn gói chính thức.

Gói này gồm giao diện đã build, máy chủ Node và migration 001–009. Dùng tên miền hoặc tên miền phụ riêng chạy ở đường dẫn gốc /, có HTTPS. Không đặt thư mục ứng dụng trong public_html. Không dùng chung cơ sở dữ liệu với dự án khác.

1. Nếu nâng cấp, dừng ứng dụng, sao lưu thư mục ứng dụng, cấu hình cPanel và cơ sở dữ liệu. Kiểm tra bản sao có thể khôi phục. Nếu đã có migration 009 khác hoặc chưa rõ nguồn gói cũ, đối chiếu schema_migrations trước khi cập nhật. Không sửa checksum và không xóa bảng. Nếu cài mới, tạo MariaDB và tài khoản riêng bằng cPanel. Đã thử trên MariaDB 11.4.
2. Giải nén vào thư mục ứng dụng. Giữ file .env riêng của máy chủ nếu đã cấu hình. Trong Setup Node.js App, chọn Node 22 từ 22.22.2 trở lên, chế độ Production và tệp khởi động app.cjs. Đặt Application URL ở gốc tên miền. Dùng lệnh kích hoạt môi trường Node mà cPanel hiển thị, rồi vào đúng thư mục chứa package.json.
3. Khai báo biến môi trường cho cả Terminal và ứng dụng Passenger. Có thể sử dụng tệp .env riêng trong thư mục ứng dụng ngoài webroot, quyền 600. Biến đã có trong Terminal hoặc cPanel ưu tiên hơn .env. Tránh cấu hình trùng.

```dotenv
NODE_ENV=production
APP_ORIGIN=https://ten-mien-cua-ban.example
DB_HOST=localhost
DB_PORT=3306
DB_NAME=prefix_ten_database
DB_EXPECTED_NAME=prefix_ten_database
DB_USER=prefix_ten_user
DB_PASSWORD="thay-bang-mat-khau-rieng"
DB_POOL_LIMIT=3
DB_POOL_QUEUE_LIMIT=20
SESSION_HOURS=12
TRUST_PROXY_HOPS=0
SETUP_SECRET=
```

4. Thay các giá trị ví dụ. APP_ORIGIN không có dấu / cuối. DB_NAME và DB_EXPECTED_NAME giống hệt nhau. Khi cần thiết lập lần đầu, chạy lệnh sau trong Terminal riêng, sao chép kết quả vào SETUP_SECRET và lưu cấu hình. Không gửi khóa vào chat hay ghi vào Git.

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

5. Cài thư viện Linux trên host, giữ optional dependencies cho sharp. Nếu CloudLinux quản lý node_modules bằng liên kết, dùng Run NPM Install trong cPanel hoặc npm install --omit=dev --include=optional trong môi trường đã kích hoạt. Với thư mục cài đặt độc lập dùng các lệnh dưới đây. Không cần chạy build lại.

```bash
npm ci --omit=dev --include=optional
npm run db:migrate
npm run check:host
```

6. Chỉ restart ứng dụng sau khi migration báo Applied hoặc Schema already up to date. Nếu lỗi, dừng và kiểm tra trạng thái migration. Không tự chạy lại DDL đang dở. Giới hạn tài khoản chạy web ở quyền thao tác dữ liệu sau khi tạo schema. Đảm bảo Passenger chạy tại thư mục chứa app.cjs. Kiểm tra /api/health và /api/ready. Tắt cache cho /api/* và trang đăng nhập. Chỉ chỉnh TRUST_PROXY_HOPS khi đã biết cấu trúc proxy.
7. Mở trang HTTPS, tạo tài khoản Developer đầu tiên bằng khóa vừa tạo. Sau khi thành công xóa giá trị SETUP_SECRET ở mọi nơi đã khai báo và restart. Với hệ thống đã thiết lập, để trống từ đầu. Thử đăng nhập và kiểm tra quyền. Ảnh được lưu riêng trên hosting nếu chưa cấu hình R2. Thử nhận hàng, duyệt in bù, xuất nguyên đơn bằng dữ liệu thử trước khi vận hành.

Nếu cần quay lại, khôi phục đồng thời mã ứng dụng và bản sao dữ liệu tương ứng khi đã dừng ghi. Không tự hạ phiên bản schema.

## Ảnh riêng trên hosting

Bản này không thêm migration. Nếu đã cài 001–009, sao lưu ứng dụng và dữ liệu, giải nén đè mã trong thư mục chứa app.cjs, giữ .env, biến cPanel và node_modules do CloudLinux quản lý. Không cần cài lại thư viện nếu đã cài đúng phiên bản ZIP 009 trước đó. Chạy npm run check:host, restart trong cPanel rồi tải lại trang. Nếu dùng bản cũ hơn, làm theo các bước nâng cấp phía trên.

- Khi chưa dùng R2, để trống R2_ENDPOINT, R2_BUCKET, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY và R2_BACKUP_BUCKET. Mặc định ảnh được ghi vào thư mục ẩn .idd-images-<DB_NAME> bên cạnh thư mục ứng dụng. Với application root /home/USER/appindongduong, thư mục ảnh ở /home/USER/.idd-images-<DB_NAME>. Bật Show Hidden Files trong File Manager nếu cần.
- Có thể đặt IMAGE_STORAGE_DIR thành đường dẫn tuyệt đối tới một thư mục riêng chỉ chứa ảnh của ứng dụng, ví dụ /home/USER/idd-private-images. Thay USER bằng tên tài khoản cPanel. Đặt quyền 700, không đặt trong thư mục phục vụ web, không dùng liên kết tượng trưng. Dùng cùng cấu hình trong Terminal và Passenger. Không thay đường dẫn hoặc tên database sau khi có ảnh nếu chưa sao chép thư mục cũ.
- Ảnh JPEG, PNG, WebP tối đa 5 MiB. Chọn ảnh mới rồi lưu hồ sơ, mẫu thiết kế, lệnh sản xuất hoặc gửi yêu cầu in bù. Hệ thống tự tải và xác minh trước khi lưu. Ảnh nháp cũ trên thiết bị phải được tải lên và gắn vào bản ghi. Dung lượng ảnh tính vào hạn mức hosting. Sao lưu đồng thời thư mục ảnh và MariaDB ở nơi riêng. Không chép ảnh vào gói cài. Ảnh chưa gắn có thể bị dọn sau 24 giờ khi chạy dọn dẹp.

## Khi dùng R2

Cấu hình bucket riêng tư, tắt truy cập công khai. Khai báo R2_ENDPOINT, R2_BUCKET, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_ENVIRONMENT=production. Bucket dự phòng R2_BACKUP_BUCKET là tùy chọn và phải khác bucket chính. Sao lưu trước và giữ nguyên thư mục ảnh. Sau khi restart, thử tải và xem một ảnh mới. Cấu hình thiếu hoặc sai có thể làm ứng dụng không khởi động hoặc không ghi được ảnh.

Ảnh mới đi thẳng lên R2. Ảnh cũ vẫn đọc từ hosting. Tài khoản Developer mở Lưu trữ hình ảnh, chọn Chuyển ảnh sang R2. Mỗi lượt tối đa 20 ảnh. Tiếp tục tới khi không còn ảnh trên hosting cần chuyển. Mỗi ảnh chỉ đổi nguồn đọc sau khi tải lại từ R2 và đối chiếu SHA-256. Nếu lỗi, kiểm tra cấu hình, tệp và dung lượng rồi chạy tiếp. Bản gốc được giữ lại khi chuyển nên chưa giải phóng dung lượng. Không tự tắt R2 sau khi chuyển vì ứng dụng sẽ cần R2 để đọc các ảnh đã chuyển và ảnh mới. Phục hồi khi cần bằng bản sao đồng bộ dữ liệu và ảnh.

## Số phiên bản bản build

Mỗi lần `npm run build` tạo số phiên bản dạng ngày.giờ Việt Nam (`YYYYMMDD.HHMMSS`) và build ID duy nhất, không dựa vào giờ mở ứng dụng. Sáu ký tự cuối của ID xuất hiện cạnh số phiên bản để phân biệt cả các lần build trong cùng giây. Số phiên bản hiển thị ở màn hình đăng nhập, chân trang và menu điện thoại. `DEV` là bản chạy mã nguồn, không phải bản phát hành.

Sau build, chạy `node scripts/package-hawkhost.mjs`. ZIP có số phiên bản trùng với giao diện và `dist/version.json`; tên ZIP cũ không có phiên bản vẫn được tạo để tương thích. Không build lại trên hosting nếu đang dùng ZIP đã đóng gói. Sau khi tải lên, có thể truy cập `/version.json` để đối chiếu phiên bản trên máy chủ với số hiển thị của ứng dụng đang mở. Nếu khác nhau, hãy hoàn tất/lưu thao tác đang làm rồi tải lại trang để nhận bản mới. Không cần xóa dữ liệu hoặc đăng xuất.

## Bản tối ưu hiệu năng

Không đổi migration hoặc dependency. Giữ .env, MariaDB và thư mục ảnh riêng. Thumbnail WebP được sinh từ ảnh gốc đã kiểm tra, không ghi đè ảnh gốc, không cần chuyển đổi ảnh cũ. Cache thumbnail RAM có giới hạn theo tiến trình và được làm mới sau restart. Luồng change feed vẫn kiểm tra phiên và quyền theo API, không cần cấu hình thêm. Sau khi CI đạt và sao lưu, giải nén ZIP, kiểm tra host và restart; thử lệnh in, dashboard, thư viện ảnh và giao diện tối trên máy thật.


## Theo dõi và sao lưu

Xem [Hướng dẫn vận hành và sao lưu](OPERATIONS.md). Tài khoản Developer mở phần lưu trữ để xem các số liệu thực tế. Mọi bản sao dữ liệu phải ở vị trí riêng, không chép vào gói build hoặc GitHub Release; việc dọn lịch sử chỉ áp dụng khi đã chốt chính sách và có sao lưu/kiểm thử phục hồi.
