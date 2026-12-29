# M05 — Hợp đồng API & Service (Thanh toán)

**Phụ trách:** Thu (TV4)

## 1. Bảng dữ liệu bổ sung
- `payments` (bổ sung cột qua migration `2026_12_28_000001_create_payment_events_and_refund_columns.php`): `refunded_amount`, `refunded_at`, `refund_reason`, `provider_refund_id`, `expires_at`.
- `payment_events`: lưu lịch sử sự kiện thanh toán/hoàn tiền và `external_event_id` (unique) để chống xử lý trùng webhook Stripe.

## 2. API Endpoints (`/api/v1`)
| Method | Endpoint | Quyền | Mô tả |
|---|---|---|---|
| `POST` | `/payments/stripe/webhook` | Public + `Stripe-Signature` | Xác minh chữ ký HMAC Stripe, chống trùng `event.id`, cập nhật `paid`/`failed`/`cancelled`, commit/hoàn tồn kho và lượt mã |
| `POST` | `/payments/orders/{orderId}/stripe-session` | `CUSTOMER` (chủ đơn) | Tạo phiên Stripe Checkout từ `orders.total` trên server, giữ tồn kho chờ webhook |
| `GET` | `/payments/orders/{orderId}` | Chủ đơn / `ADMIN` / `EMPLOYEE` | Đọc trạng thái thanh toán thật từ DB (không tin URL redirect) |
| `GET` | `/admin/payments` | `ADMIN`, `EMPLOYEE` | Danh sách giao dịch đối soát (lọc `status`, `provider`, `q`) |
| `GET` | `/admin/payments/{id}` | `ADMIN`, `EMPLOYEE` | Chi tiết giao dịch kèm `payment_events` |
| `POST` | `/admin/payments/orders/{orderId}/cod-collect` | `ADMIN` hoặc `EMPLOYEE` có `manage_orders` | Ghi nhận đã thu tiền COD |
| `POST` | `/admin/payments/orders/{orderId}/refund` | `ADMIN` (chỉ Admin) | Hoàn tiền đơn Stripe đã thanh toán khi hủy đơn, hoàn tồn & hoàn lượt mã |

## 3. Biến môi trường cần cấu hình (`backend/.env`)
- `STRIPE_KEY`, `STRIPE_SECRET`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_CURRENCY=vnd`, `FRONTEND_URL=http://localhost:5173`.

## 4. Phạm vi & ghi chú tích hợp với M04/M06 (TV3 — Huyền)
- Theo đặc tả Word (`Dac_ta_chuc_nang_Laravel_React_MySQL.docx`), M05 chỉ hỗ trợ **2 phương thức thanh toán**: `cod` và `stripe` (không hỗ trợ `bank_transfer` ở phiên bản đầu).
- Khi tích hợp ở M04 (`Checkout.tsx`, `CheckoutController.php`):
  - Bỏ lựa chọn `bank_transfer` trên `Checkout.tsx` để khớp đặc tả.
  - Khi tạo đơn `stripe`, gọi `InventoryService::reserveForOrder()` rồi ở FE gọi `POST /api/v1/payments/orders/{orderId}/stripe-session` để chuyển hướng sang `checkout_url`.
  - Khi khách hủy đơn ở M06 (`OrderController::cancelMyOrder()`), gọi `InventoryService::releaseForOrder()` và `CouponCalculator::releaseForOrder()`.
