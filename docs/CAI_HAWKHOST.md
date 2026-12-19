# Cài In Đông Dương SQL trên Hawk Host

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
7. Mở trang HTTPS, tạo tài khoản Developer đầu tiên bằng khóa vừa tạo. Sau khi thành công xóa giá trị SETUP_SECRET ở mọi nơi đã khai báo và restart. Với hệ thống đã thiết lập, để trống từ đầu. Thử đăng nhập và kiểm tra quyền. Tải ảnh đính kèm cần cấu hình R2 riêng. Thử nhận hàng, duyệt in bù, xuất nguyên đơn bằng dữ liệu thử trước khi vận hành.

Nếu cần quay lại, khôi phục đồng thời mã ứng dụng và bản sao dữ liệu tương ứng khi đã dừng ghi. Không tự hạ phiên bản schema.
