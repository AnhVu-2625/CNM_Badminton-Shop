# PostgreSQL online — Neon

[Database local](DATABASE.md) · [README](../README.md)

## Trạng thái ngày 19/12/2026

Đã chuyển database Docker PostgreSQL 17 lên Neon PostgreSQL 18 tại Singapore bằng pg_dump/pg_restore. Database online tên `neondb`. Đã đối chiếu số dòng của đủ 47 bảng: khớp bản local; gồm 12 migration, 3 tài khoản, 11 sản phẩm, 1 đơn và 20 dòng tồn kho. Đây là số liệu lúc chuyển, có thể thay đổi khi sử dụng.

Bản sao lưu nằm ở `backups/` trên máy đã chuyển; thư mục này và `.env.neon` được Git bỏ qua. PostgreSQL local và volume vẫn được giữ. Database online dùng cho tích hợp nhóm; từng người tiếp tục dùng Docker local để phát triển và chạy test phá dữ liệu.

## 1. Cấu hình riêng trên mỗi máy

Tạo `.env.neon` ở gốc dự án, lưu chuỗi kết nối thật từ Neon Connect:

```dotenv
NEON_DATABASE_URL="postgresql://USER:PASSWORD@HOST/neondb?sslmode=require&channel_binding=require"
```

Không gửi file hoặc connection string vào chat/PR/Git. Người mới cần cài dependency Backend và tạo APP_KEY theo hướng dẫn local trước. Không chia sẻ tài khoản đăng nhập Neon cá nhân; chủ project mời thành viên qua chức năng quản lý thành viên của Neon.

## 2. Chạy Laravel kết nối Neon

Chạy từ gốc dự án; Docker Desktop đã mở, `backend/.env` và dependency đã có:

```powershell
docker compose --env-file .env --env-file .env.neon -f compose.neon.yaml --profile tools run --rm php php artisan config:clear
docker compose --env-file .env --env-file .env.neon -f compose.neon.yaml --profile app up -d --build api
```

`compose.neon.yaml` là cấu hình độc lập; không ghép nó với `compose.yaml`. Hai cấu hình dùng cùng tên service API để chuyển qua lại tại cổng 8000. Cảnh báo orphan PostgreSQL/Adminer local có thể xuất hiện: giữ nguyên các container đó, không thêm `--remove-orphans`.

Frontend vẫn dùng `VITE_API_URL=http://localhost:8000/api/v1` trong `frontend/.env`:

```powershell
cd frontend
npm ci
npm run dev -- --host 127.0.0.1 --strictPort
```

Mở http://localhost:5173. Dùng chế độ API thật; `dev:demo` dùng dữ liệu trình duyệt riêng. Frontend không được giữ chuỗi kết nối PostgreSQL.

Chỉ database đã online. Laravel API và Frontend vẫn chạy trên máy; chưa có URL website công khai. Chỉ đổi `backend/.env` sẽ không đổi kết nối DB của container: phải dùng đúng file Compose. Cấu hình Neon đặt rõ `DB_PORT=5432` để không kế thừa cổng Docker local `5433`; chuỗi Neon thường không ghi cổng.

## 3. Quay lại database Docker local

```powershell
docker compose --profile tools run --rm php php artisan config:clear
docker compose --profile app up -d --build api
```

Dữ liệu hai nơi độc lập, không tự đồng bộ. Không dùng script Start-Database để cập nhật Neon: script đó chuẩn bị database local.

## 4. Migration và kiểm thử

- Một người phụ trách chạy migration trên Neon sau khi PR schema đã được duyệt và có backup.
- Các thành viên kiểm tra migration trên local trước; không chạy `migrate:fresh`, reset, seed lại hoặc test `RefreshDatabase` trên Neon tích hợp.
- Giữ PostgreSQL Docker cho yêu cầu phát triển. Nếu thầy bắt buộc database server phải do nhóm tự chạy Docker, cần chuyển sang VPS; Neon là dịch vụ PostgreSQL được quản lý.
- Neon Free có quota và chế độ nghỉ khi không hoạt động; kết nối đầu tiên có thể chậm. Kiểm tra bảng giá trước khi nâng cấp hoặc thêm tài nguyên.
- Tài khoản ứng dụng demo giữ nguyên để thử nghiệm; không dùng mật khẩu mẫu cho website công khai.

## 5. Công cụ chuyển dữ liệu

Cần Python và Docker. Công cụ đọc bí mật từ `.env.neon`, truyền qua biến môi trường; không in mật khẩu. Kết nối trực tiếp được suy ra từ hostname Neon để thực hiện dump/restore, ứng dụng có thể dùng endpoint pooler.

```powershell
python scripts/neon-database.py inspect
python scripts/neon-database.py backup
# Thay đường dẫn bằng file vừa sao lưu; restore chỉ cho phép khi Neon chưa có bảng public.
python scripts/neon-database.py restore --backup backups/TEN-BAN-SAO.dump
python scripts/neon-database.py verify --backup backups/TEN-BAN-SAO.dump
```

Đã chuyển xong thì không chạy restore lại. Restore dùng một transaction, không xóa bảng cũ; công cụ từ chối database public không trống. Lệnh verify so số bảng và một số bảng nghiệp vụ chính với manifest JSON của backup; sau lần chuyển đã đối chiếu riêng toàn bộ 47 bảng. Với lần chuyển mới, dừng API và các nguồn ghi dữ liệu trong lúc backup/đối chiếu. Lưu thêm backup ở nơi riêng được bảo vệ; file backup trên một máy không thay thế kế hoạch sao lưu định kỳ.

`psql` xác nhận TLS ở phía client. Thông tin pg_stat_ssl từ phía server qua proxy Neon có thể phản ánh kết nối nội bộ, không dùng riêng giá trị đó để kết luận đường truyền từ máy không có TLS.

## Nguồn chính thức

- [Neon: gói dịch vụ](https://neon.com/docs/introduction/plans)
- [Neon: kết nối](https://neon.com/docs/connect/connect-from-any-app)
- [PostgreSQL: pg_dump](https://www.postgresql.org/docs/17/app-pgdump.html)
