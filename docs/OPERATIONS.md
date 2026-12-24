# Vận hành In Đông Dương SQL (HawkHost)

## 1. Theo dõi trước khi nâng cấu hình hosting

Tài khoản Developer → **Lưu trữ hình ảnh → Chỉ số vận hành → Lấy chỉ số vận hành**.

- Chỉ lấy theo yêu cầu, không chạy truy vấn nền. Việc đọc đồng thời giới hạn một lượt mỗi tiến trình Node; hai truy vấn SQL tổng hợp có giới hạn chạy hai giây mỗi câu.
- API: số phản hồi đã gửi xong, lỗi 5xx, kết nối bị ngắt, số đang xử lý và thời gian phản hồi trung bình/cao nhất. Cửa sổ 15 phút tính theo phút, giới hạn phạm vi từng tiến trình; mất khi restart. Không lưu URL, dữ liệu nhập, danh tính, token, nội dung hay mật khẩu.
- RAM là RSS/heap của tiến trình trả lời. Pool MariaDB là số đang dùng/rảnh/chờ và giới hạn cấu hình của tiến trình đó; có thể đổi ngay sau khi đọc. Nếu cấu trúc pool của driver không hỗ trợ, hiển thị “Chưa đo được”. Không dùng chỉ số từng tiến trình để suy ra toàn bộ LVE/cPanel; đối chiếu cPanel Resource Usage, lỗi 503, CPU, RAM và I/O.
- Kho ảnh là tổng byte trong registry SQL (ảnh ACTIVE, STAGED, bản ghi DELETED; phân biệt ảnh có khóa local). Không đo kích thước tệp vật lý, bản sao giữ lại từ quá trình chuyển R2, bản sao lưu, tệp mồ côi, thumbnail hoặc hạn mức HawkHost.
- Lượt VERIFY gần nhất chỉ phản ánh **nhóm ảnh tối đa 500 bản ghi**; ngày là lúc tạo nhóm, không phải thời điểm hoàn tất. Xem tình trạng từng ảnh ở Lưu trữ hình ảnh. Không suy ra toàn bộ kho đã sao lưu hoặc đã kiểm tra nếu còn nhóm khác/chưa xử lý/lỗi.
- Nên ghi lại chỉ số sau một ngày giao việc bình thường, khi nhiều thiết bị mở app và lúc thao tác bị chậm. Không có số liệu production thì chưa kết luận cần mua VPS, tăng pool hay nâng gói hosting.

## 2. Sao lưu đầy đủ theo cùng mốc thời gian

**Chưa có tác vụ tự động sao lưu toàn bộ MariaDB + ảnh.** Tác vụ sao lưu/VERIFY R2 trong ứng dụng chỉ xử lý ảnh; zip cài đặt ứng dụng chỉ gồm mã nguồn đã build, không mang dữ liệu sản xuất. Quy trình bên dưới do người vận hành chủ động thực hiện trên tài khoản và database đã xác minh. Không chạy từ môi trường test hoặc cloud AI, không dùng tài khoản DB root và không gửi mật khẩu qua chat.

### 2.1 Lập lịch dừng ghi và kiểm tra kho ảnh

1. Chọn giờ nghỉ, thông báo và bảo đảm mọi người đã lưu lệnh/thoát chỉnh sửa; dừng tiến trình import, sao lưu, restore, chuyển ảnh và dọn dữ liệu.
2. Kiểm tra database đúng tên trong biến môi trường riêng trên HawkHost, kiểm tra kho ảnh theo Lưu trữ hình ảnh:
   - Nếu dùng hosting: toàn bộ thư mục riêng do IMAGE_STORAGE_DIR cấu hình; nếu không có biến này, mặc định ở thư mục cha của application root, tên `.idd-images-<tên database>`. File Manager cần bật hiển thị tệp ẩn.
   - Nếu dùng R2: ảnh có thể nằm ở cả R2 lẫn hosting (đặc biệt đang chuyển dở). Trước khi dừng app, dùng nút **Tạo bản sao lưu** và xử lý từng ảnh/nhóm 500; tiếp tục các nhóm sau cho tới khi hết, sau đó chạy **Kiểm tra bản sao lưu** cho các nhóm. Xử lý hết lỗi và đối chiếu tổng nhóm xác minh đạt với tổng ảnh ACTIVE tại bước Lấy chỉ số vận hành; tất cả nhóm phải hoàn tất, không còn PENDING/FAILED. Không chỉ dựa vào tỷ lệ _đã từng sao lưu_ ở màn hình coverage. Không cho phép người dùng ghi trong giai đoạn này. Bước này chỉ xác minh ảnh ACTIVE, không thay thế bản sao toàn bộ bucket.
3. Trong cPanel Setup Node.js App/Passenger, dừng ứng dụng. Nếu tài khoản tự động đánh thức tiến trình qua HTTP, bật chế độ bảo trì/ngăn yêu cầu tới app trước khi dừng. Xác nhận mọi process đã dừng, không còn cron/API/ứng dụng khác ghi vào database hay kho ảnh. Nếu không thể xác nhận dừng ghi, **không gọi bản sao dưới đây là snapshot đồng bộ**; chọn thời gian bảo trì khác. Không đổi tên hoặc di chuyển dữ liệu đang chạy.

### 2.2 Xuất MariaDB (cPanel hoặc Terminal)

- cPanel → phpMyAdmin → chọn đúng database In Đông Dương hiện hành; Export → Custom → SQL, tất cả bảng, structure + data, có charset UTF-8, lưu file SQL private. Không chọn hoặc gộp database khác (Thờ Phượng Pro...). Xác nhận export không có lỗi và không rỗng. Không lưu mật khẩu DB vào file hướng dẫn hoặc ảnh chụp màn hình.
- Nếu cPanel Terminal có mariadb-dump/mysqldump, có thể xuất bằng lệnh dưới đây từ shell riêng. Tạo một thư mục backup mới ngoài public_html/HTTP root, ngoài repo Git và bên ngoài thư mục nguồn ảnh. Thay biến ví dụ bằng đúng giá trị riêng của tài khoản. Ví dụ bash (mật khẩu nhập tại prompt, không điền vào lệnh):

```bash
umask 077
# Chọn một thư mục mới, riêng tư, chưa tồn tại.
BACKUP_DIR="$HOME/private-backups/idd-$(date +%Y%m%d-%H%M%S)"
mkdir -m 700 -p "$HOME/private-backups" || exit 1
mkdir -m 700 "$BACKUP_DIR" || exit 1
# Điền DB host, port, tài khoản riêng, tên chính xác đã đối chiếu trên cPanel.
read -r -p "DB host: " DB_HOST
read -r -p "DB port: " DB_PORT
read -r -p "DB user: " DB_USER
read -r -p "DB name: " DB_NAME
# Chỉ tiếp tục với database đúng của In Đông Dương.
mariadb-dump --host="$DB_HOST" --port="$DB_PORT" --user="$DB_USER" --password \
  --single-transaction --quick --default-character-set=utf8mb4 "$DB_NAME" \
  > "$BACKUP_DIR/database.sql" || exit 1
test -s "$BACKUP_DIR/database.sql" || exit 1
```

Đổi tên chương trình sang mysqldump nếu chỉ có mysqldump và đúng phiên bản máy chủ. Nếu quyền thiếu hoặc không có CLI, dùng phpMyAdmin và đưa file export vào thư mục backup riêng. Không tự cấp quyền rộng, không xuất tất cả databases, không dùng --force khi lỗi.

### 2.3 Sao chép đúng kho ảnh trong thời gian vẫn dừng ghi

- Hosting: sao chép toàn bộ thư mục ảnh riêng sang một archive cùng thư mục backup, không đặt archive bên trong thư mục ảnh. Dùng File Manager để nén/sao chép private hoặc Terminal. Không di chuyển hoặc xóa ảnh gốc; giữ nguyên DB registry và khóa tệp. Nếu kho chưa có thư mục vì chưa chứa ảnh, xác nhận điều đó với ứng dụng/SQL và ghi chú, không tự tạo hoặc giả định đã sao lưu.
- Ví dụ Terminal (đường dẫn thành phần riêng do người vận hành tự đối chiếu):

```bash
read -r -p "Thư mục ảnh thực tế (đường dẫn tuyệt đối): " IMAGE_DIR
test -d "$IMAGE_DIR" || exit 1
tar -C "$IMAGE_DIR" -czf "$BACKUP_DIR/images.tar.gz" . || exit 1
tar -tzf "$BACKUP_DIR/images.tar.gz" >/dev/null || exit 1
```

- R2: giữ nguyên toàn bộ bucket nguồn và tạo bản sao snapshot **đầy đủ** sang nơi riêng thuộc quyền kiểm soát của xưởng tại cùng mốc đã dừng ghi, bao gồm cả các object chưa ACTIVE nếu còn tồn tại. Dùng công cụ export/copy đã cấu hình của người vận hành hoặc provider; không phát hành link public, không nhập credential vào lệnh/chat và không xóa bucket gốc. Lưu manifest key + checksum size/hash và kiểm tra lại các bản sao; không xem ETag như SHA-256. Tác vụ BACKUP/VERIFY R2 đã chạy ở app hỗ trợ kiểm tra ảnh ACTIVE, nhưng bảng job không xác nhận mọi object đã được snapshot. Nếu chưa có cách tạo và đối chiếu bản sao R2 đầy đủ, ghi nhận **chưa hoàn thành backup ảnh R2**, không tự tuyên bố thành công. Trường hợp kho hỗn hợp thì cần sao chép và xác minh cả hosting lẫn R2.

### 2.4 Xác minh và lưu bản sao

- Ghi mốc giờ UTC+7 bắt đầu/kết thúc, tên phiên bản app đang chạy, database đã xuất, dạng kho ảnh, số mục/byte và kết quả kiểm tra ở manifest private. Không ghi mật khẩu, token, chuỗi kết nối hoặc file môi trường vào manifest chung.
- Với dump + archive hosting, từ thư mục backup riêng: `sha256sum database.sql images.tar.gz > SHA256SUMS`, sau đó `sha256sum -c SHA256SUMS`. Nếu chỉ có R2, lập checksum cho dump và manifest R2 (không dùng tên file không tồn tại). Kiểm tra riêng danh sách tệp/manifest của bản sao. Checksum archive chỉ phát hiện thay đổi byte; không chứng minh database import được.
- Giữ thư mục quyền 700 và tệp 600 hoặc quyền tương đương trên môi trường hosting, mã hóa bản sao ngoài tài khoản hosting nếu nơi lưu hỗ trợ. Chuyển bản sao vào nơi private độc lập đã được chủ xưởng cho phép, kiểm tra lại hash sau khi chép. Không commit Git, không đặt dưới public_html, không gửi lên chat/email. Giữ riêng các giá trị cấu hình/khóa cần khôi phục trong kho bí mật đã được phê duyệt, không gộp vào ZIP phát hành.
- Chỉ bật lại ứng dụng khi snapshot và ghi nhận mốc hoàn tất (hoặc có thông báo rõ lỗi nào chưa hoàn thành); chạy kiểm tra startup và login sau khi bật. Không để website production dừng vô hạn vì backup lỗi.

### 2.5 Thử khôi phục (database riêng, không tự động khôi phục production)

1. Tạo database, user, application root và thư mục ảnh thử **khác production**. Nếu có R2, dùng bucket thử riêng với credential riêng, không cấp ghi bucket nguồn. Tắt thông báo/cron/tác vụ ngoài hệ thống thử.
2. Kiểm tra checksum. Import database.sql vào database thử **trống** đã xác nhận tên, sau đó giải nén/copy ảnh vào đúng kho thử với cấu trúc key relative như gốc (local và R2). Không đè lên database/kho đang chạy; không thực hiện DROP/DELETE trên production. Không chạy lại migration tự động trước khi đối chiếu schema.
3. Dùng cùng phiên bản app với snapshot, cấu hình DB_EXPECTED_NAME trùng tên database thử, xác nhận schema/migrations theo `check:host` và readiness. Kiểm tra số lượng đơn/khách/biến thể, mở mẫu thiết kế và ảnh thực, đối chiếu sha256 trong registry với ảnh đã phục hồi, kiểm thử lệnh in/quyền trên bản test với dữ liệu phù hợp (không gửi ra bên ngoài). Ghi kết quả, thời gian restore, mục nào chưa khôi phục được. Sao lưu chỉ được coi là đã kiểm thử restore sau khi toàn bộ kiểm tra kết thúc thành công.
4. Khi production gặp sự cố, quyết định phục hồi riêng sau khi đã đánh giá mất dữ liệu kể từ mốc snapshot, bảo toàn bản lỗi hiện tại và thống nhất thời gian dừng ghi. Không tự phát động restore/purge.

## 3. Đề xuất giữ lịch sử (chưa bật xóa tự động)

Đây là **mốc đề xuất để chủ xưởng quyết định**, chưa phải TTL trong ứng dụng. Không thêm migration hoặc job xóa và không xóa bất cứ bản ghi nào lúc cập nhật này.

| Dữ liệu                          | Mốc đề xuất ban đầu                                                | Điều kiện trước khi xóa/chuyển archive                                                                                                                       |
| -------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| change_events                    | 30–90 ngày                                                         | Bổ sung resync checkpoint và bắt buộc refresh khi cursor cũ hơn watermark; kiểm thử chuyển quyền, mất kết nối lâu, tab cũ. Không truncate hoặc reset cursor. |
| notifications                    | Thông báo đã đọc 90 ngày, chưa đọc giữ đến khi có chính sách       | Kiểm tra không ảnh hưởng đồng bộ; chỉ xử lý theo lô nhỏ, bảo toàn tác vụ chưa đọc/cần xử lý.                                                                 |
| audit_logs                       | Giữ trực tuyến ít nhất 12 tháng; archive dài hơn nếu chủ xưởng cần | Xác minh quy định lưu nội bộ, lịch sử giao nhận, phiếu và các quan hệ; archive riêng có checksum và kiểm thử restore, không xóa lịch sử nghiệp vụ.           |
| Customer import / job trung gian | Dữ liệu tải lên/nháp hết hạn 30 ngày; kết quả tổng hợp 180 ngày    | Không xóa customer/sales/production đã phát sinh, kiểm tra foreign key và job đang chạy/lỗi.                                                                 |
| Image backup jobs và bản sao     | Hàng ngày 7 mốc, tuần 4 mốc, tháng 6 mốc (đề xuất)                 | Chỉ xoay vòng sau khi có backup đầy đủ DB + ảnh, bản copy độc lập, test restore đạt và chủ xưởng duyệt. Không xóa nguồn ảnh hoặc bản sao duy nhất.           |

Trước khi áp dụng: thống nhất tuổi dữ liệu và nghĩa vụ đối soát; đo kích thước thực, sao lưu đồng bộ, triển khai dry-run chỉ báo số lượng theo phạm vi, kiểm thử restore/kết nối lâu, xin duyệt lần xóa đầu. Tách dữ liệu nghiệp vụ/sổ sách khỏi trạng thái kỹ thuật tạm thời; không dọn trực tiếp bằng SQL khi chưa có kế hoạch và không tăng pool/retention theo cảm tính.
