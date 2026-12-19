# Hướng dẫn database cho cả nhóm

[README dự án](../README.md) · [Phân công chi tiết](../TODO.md) · [Quy trình làm việc](TEAM-WORKFLOW.md)

## Database đã tạo

Trên máy hiện tại đã khởi tạo **PostgreSQL `badminton_shop` bằng Docker**, chạy thành công 12 migration, tạo 47 bảng (gồm bảng `migrations`) và nạp dữ liệu mẫu: 3 tài khoản, 11 sản phẩm, 20 dòng tồn kho. Đây là số liệu sau lần khởi tạo, có thể thay đổi khi phát triển. Có cấu trúc bảng không đồng nghĩa đã hoàn thiện 14 module.

Mỗi thành viên chạy database riêng trên máy mình bằng cùng migration/seeder trong Git. Docker volume và dữ liệu trên máy này không tự đi theo khi clone/pull code. Không cần xin file SQL hoặc mật khẩu của người khác để bắt đầu.

Đã kiểm tra ngày 18/12/2026: kết nối Laravel `pgsql`, đăng nhập tài khoản mẫu, truy vấn dashboard và đăng nhập Adminer đều thành công. Tài khoản ứng dụng không có quyền superuser.

## Cấu hình PostgreSQL hiện tại

- PostgreSQL 17 chạy trong service `postgres`; Laravel dùng `DB_CONNECTION=pgsql`.
- User ứng dụng `badminton` được tạo bởi `docker/postgres/01-app-user.sh`, có quyền tạo bảng trong schema `public`, không có quyền superuser.
- `POSTGRES_APP_PASSWORD` ở `.env` gốc là mật khẩu ứng dụng/Adminer; `POSTGRES_PASSWORD` là mật khẩu quản trị của user `postgres`, không dùng để đăng nhập tài khoản `badminton`.
- Khi chuyển từ cấu hình MySQL cũ, script bổ sung biến PostgreSQL và cập nhật `backend/.env`; dữ liệu PostgreSQL được tái tạo từ migration/seeder. Không tự sao chép dữ liệu phát sinh từ MySQL. Volume MySQL cũ được giữ riêng, không bị xóa khi chuyển cấu hình.

## 1. Chuẩn bị

- Cài và mở Docker Desktop, dùng Linux containers; `docker info` và `docker compose version` phải chạy được.
- Lấy code dự án có `compose.yaml`, thư mục `docker/` và `scripts/Start-Database.ps1`.
- Mở PowerShell tại thư mục gốc có README và compose.yaml, không đứng trong `backend/` hoặc `frontend/`.
- Cổng mặc định: PostgreSQL `5433`, Adminer `8081`. Không cần cài PostgreSQL/PHP/Composer trực tiếp trên Windows cho các lệnh dưới đây.

## 2. Khởi tạo lần đầu trên máy từng người

```powershell
powershell -NoProfile -File scripts/Start-Database.ps1 -Seed
```

Script tự thực hiện:

1. Kiểm tra Docker và tạo `.env` ở gốc với mật khẩu local ngẫu nhiên nếu chưa có.
2. Tạo `backend/.env` từ mẫu nếu chưa có; cập nhật các biến DB để dùng PostgreSQL Docker của dự án. Các cấu hình khác được giữ nguyên.
3. Khởi động PostgreSQL/Adminer và tạo volume lưu dữ liệu.
4. Build PHP tools có driver PostgreSQL, cài dependency Composer theo lockfile, tạo APP_KEY nếu thiếu.
5. Xóa cache cấu hình, chạy migration và nạp dữ liệu mẫu khi có `-Seed`.

Lần đầu cần Internet để tải image/dependency. Chờ script báo PostgreSQL và URL Adminer; nếu lỗi thì đọc thông báo và sửa nguyên nhân trước khi tiếp tục. Không sao chép đè `.env` đã cấu hình bằng file mẫu.

## 3. Xem các bảng bằng trình duyệt

Mở **http://127.0.0.1:8081** và đăng nhập:

| Trường | Giá trị mặc định |
|---|---|
| System | PostgreSQL |
| Server | `postgres` |
| Username | `badminton` |
| Password | Giá trị `POSTGRES_APP_PASSWORD` trong `.env` **ở gốc dự án trên máy mình** |
| Database | `badminton_shop` |

Adminer chạy trong mạng Docker nên dùng Server `postgres`, không nhập `localhost:5433`. Chọn database rồi bấm tên bảng để xem cấu trúc hoặc Select data để xem dữ liệu.

Kết nối bằng công cụ chạy trực tiếp trên Windows (ví dụ PostgreSQL client): Host `127.0.0.1`, Port `5433`, cùng database/user/password. Các giá trị thực tế xem trong `.env` nếu đã tùy chỉnh.

## 4. Tài khoản dữ liệu mẫu

Sau khi chạy `-Seed`:

| Username | Email | Vai trò |
|---|---|---|
| `admin` | `admin@badminton.local` | Admin |
| `staff` | `staff@badminton.local` | Nhân viên |
| `customer` | `customer@badminton.local` | Khách hàng |

Mật khẩu chung: `Password@123`, chỉ dùng phát triển local. Đây là tài khoản ứng dụng, không phải tài khoản đăng nhập Adminer. Khách vãng lai không cần tài khoản.

Dữ liệu của `npm run dev:demo` nằm riêng trên trình duyệt. Muốn kiểm thử PostgreSQL phải chạy Backend/API thật và Frontend ở chế độ API; việc tạo database chưa tự nối toàn bộ UI demo sang API thật.

## 5. Làm việc hằng ngày

Tất cả lệnh Docker bên dưới chạy từ gốc dự án.

```powershell
# Bật lại database và trang quản lý đã khởi tạo
docker compose up -d --wait postgres adminer

# Xem trạng thái và log
docker compose ps
docker compose logs --tail 50 postgres

# Kiểm tra migration đã chạy
docker compose --profile tools run --rm php php artisan migrate:status

# Sau khi pull code có migration mới
docker compose --profile tools run --rm php php artisan migrate --force

# Dừng, giữ nguyên dữ liệu
docker compose stop
```

Nếu vừa clone hoặc dependency thay đổi, chạy lại script **không thêm `-Seed`**:

```powershell
powershell -NoProfile -File scripts/Start-Database.ps1
```

Chỉ nạp seed khi muốn tạo/cập nhật lại dữ liệu mẫu. Seeder hiện có thể đặt lại tồn kho mẫu, vì vậy không chạy `-Seed` mỗi ngày.

## 6. Ai sửa database ở đâu?

| Chủ sở hữu | Phần dữ liệu chính | Migration/seed mới đặt tại |
|---|---|---|
| Mỹ (TV1) | Xác thực và tài khoản; Quản lý người dùng; Gửi email — Mailtrap | `backend/app/Modules/Authentication/Database/`; `backend/app/Modules/UserManagement/Database/`; `backend/app/Modules/Email/Database/` |
| Vũ (TV2) | Duyệt yêu cầu sản phẩm; Tư vấn và tiện ích cầu lông | `backend/app/Modules/ProductApprovals/Database/`; `backend/app/Modules/BadmintonUtilities/Database/` |
| Huyền (TV3) | Giỏ hàng và đặt hàng; Đơn hàng; Thống kê và báo cáo | `backend/app/Modules/CartCheckout/Database/`; `backend/app/Modules/Orders/Database/`; `backend/app/Modules/Reports/Database/` |
| Thu (TV4) | Thanh toán; Kho; Khuyến mãi | `backend/app/Modules/Payments/Database/`; `backend/app/Modules/Inventory/Database/`; `backend/app/Modules/Promotions/Database/` |
| Quốc (TV5) | Sản phẩm, danh mục và thương hiệu; Đánh giá sản phẩm; Chatbot trợ lý | `backend/app/Modules/Catalog/Database/`; `backend/app/Modules/Reviews/Database/`; `backend/app/Modules/Chatbot/Database/` |

Trong mỗi đường dẫn, schema mới nằm ở `Migrations/`, seed riêng ở `Seeders/ModuleSeeder.php`. Module có thể đọc dữ liệu của module khác qua hợp đồng đã thống nhất; không tự sửa bảng của người khác. Chatbot/email/báo cáo/tiện ích không bắt buộc có bảng riêng nếu nghiệp vụ chưa cần.

- Migration lịch sử ở `backend/database/migrations/` đã được dùng để tạo database: giữ nguyên tên và nội dung, thêm migration mới để thay đổi schema.
- Không sửa cấu trúc trực tiếp trong Adminer rồi chỉ gửi ảnh cho nhóm: thay đổi phải được thể hiện bằng migration trong Git.
- Timestamp migration cần đúng thứ tự khóa ngoại. PR thay đổi bảng liên module phải được người phụ trách liên quan review.
- `compose.yaml`, `docker/`, script khởi tạo và cấu hình chung do Mỹ (TV1) điều phối thay đổi; từng người tập trung vào thư mục module mình.

## 7. Lưu dữ liệu và xử lý lỗi thường gặp

- Volume: `badminton-shop_postgres_data`. `docker compose stop` hoặc `docker compose down` giữ dữ liệu; **`docker compose down -v` xóa dữ liệu**, không dùng để khởi động thông thường.
- Docker chưa mở: mở Docker Desktop, chờ engine sẵn sàng rồi chạy lại script.
- Trùng cổng: đổi `POSTGRES_PORT` hoặc `ADMINER_PORT` trong `.env` gốc, chạy lại script không `-Seed`; truy cập bằng cổng vừa chọn.
- Sai mật khẩu: kiểm tra `.env` trên chính máy đang chạy. Đổi biến môi trường không tự đổi mật khẩu của PostgreSQL đã có dữ liệu trong volume.
- Không commit `.env`, mật khẩu, SQL dump chứa dữ liệu riêng hoặc thư mục dữ liệu PostgreSQL. File mẫu chỉ ghi tên biến.
- PHP trong Compose dùng `postgres:5432`; PHP chạy trên Windows dùng `127.0.0.1:5433`. Script đã cấu hình hai trường hợp này.
- Các test dùng `RefreshDatabase` phải chạy trên database test riêng/SQLite in-memory; không chạy chúng với kết nối PostgreSQL phát triển chứa dữ liệu cần giữ. Service `php` mặc định truyền kết nối PostgreSQL phát triển, nên cần ghi đè môi trường test trước khi dùng nó chạy PHPUnit.

## Chạy website với database này

Xem [hướng dẫn Frontend nối API Docker](../README.md#chạy-frontend-nối-api-postgresql-bằng-docker). Service `api` chạy Laravel ở cổng 8000; Frontend chạy riêng bằng Vite ở cổng 5173. Mở http://localhost:5173 để khớp CORS mặc định.

## Database online

Xem [hướng dẫn bắt đầu với PostgreSQL cloud miễn phí](DATABASE-CLOUD.md). Đã chuyển 47 bảng lên Neon ngày 19/12/2026; cấu hình API cloud và cách quay lại database Docker nằm trong hướng dẫn này. Database local vẫn giữ riêng.
