# Badminton Shop Management System

Monorepo: `backend/` (Laravel 12 API + MySQL) và `frontend/` (React + TypeScript + Vite + Tailwind).

## Yêu cầu
- PHP 8.3+ (Composer), Node 20+, MySQL 8

## Chạy Backend
```bash
cd backend
cp .env.example .env
# chỉnh DB_* trong .env cho MySQL local
composer install
php artisan key:generate
php artisan migrate --seed
php artisan storage:link
php artisan serve
```
API: `http://localhost:8000/api/v1`

## Chạy Frontend
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```
Web: `http://localhost:5173`

## Tài khoản demo (Seeder)
- Admin: `admin@badminton.local` / `Password@123`
- Nhân viên: `staff@badminton.local` / `Password@123`
- Khách hàng: `customer@badminton.local` / `Password@123`

## Chức năng đã triển khai
- Auth: đăng ký/đăng nhập Sanctum, phân quyền ADMIN/EMPLOYEE/CUSTOMER (middleware backend), Google/Facebook Socialite redirect+callback, quên mật khẩu OTP qua Mail (Mailtrap cấu hình `.env`).
- Catalog: danh mục/thương hiệu/sản phẩm/biến thể/tồn kho, tìm kiếm-lọc, trang chi tiết.
- Luồng duyệt sản phẩm (bắt buộc): nhân viên tạo/sửa/xóa => tạo `product_approval_requests` (pending, lưu old/new), Admin approve/reject; chỉ approve mới áp dụng dữ liệu thật.
- Giỏ hàng + checkout (guest/customer), tạo đơn, kiểm tra tồn kho bằng transaction, trừ kho (COD/bank), lịch sử đơn khách hàng.
- Admin/Employee dashboard: thống kê, quản lý sản phẩm, duyệt yêu cầu, quản lý đơn hàng/cập nhật trạng thái, xem tồn kho.
- Chatbot rule-based lấy dữ liệu sản phẩm thật từ DB (sẵn sàng gắn AI API qua config).
- DB: migrations đầy đủ cho users/roles/permissions/social/otp/catalog/approval/inventory/orders/payments/promotions/wishlist/reviews/support/returns/warranty/audit.

## Cấu hình tích hợp
Điền trong `backend/.env`: `MAIL_*` (Mailtrap), `GOOGLE_*`, `FACEBOOK_*`, `STRIPE_*`, `FRONTEND_URL`. Không hardcode secret.

## Ghi chú
- Chạy `php artisan migrate --seed` trên MySQL để tạo schema + dữ liệu mẫu.
- Stripe webhook/confirm production-hardening và một số màn hình quản trị nâng cao (POS UI, nhập/xuất kho UI chi tiết, báo cáo nâng cao) cần tiếp tục mở rộng trên nền tảng đã dựng.
