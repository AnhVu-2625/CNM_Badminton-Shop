# M08 — Hợp đồng API & Service (Khuyến mãi)

**Phụ trách:** Thu (TV4)

## 1. Bảng dữ liệu bổ sung
- `promotions` (migration `2026_12_28_000001_add_limits_and_coupon_usages_table.php`): bổ sung `max_discount_amount`, `per_user_limit`.
- `coupon_usages`: theo dõi lượt dùng theo `(coupon_id, order_id)` (`unique`) để hỗ trợ giữ/hoàn lượt an toàn khi tạo/hủy đơn.

## 2. API Endpoints (`/api/v1`)
| Method | Endpoint | Quyền | Mô tả |
|---|---|---|---|
| `POST` | `/coupons/validate` | `CUSTOMER` | Kiểm tra hợp lệ, tính `discount_amount`, trả lý do cụ thể nếu từ chối (`422`) |
| `GET` | `/admin/promotions` | `ADMIN` (tất cả), `EMPLOYEE` (chỉ mã đang áp dụng) | Tra cứu danh sách chương trình, coupon & điều kiện |
| `GET` | `/admin/promotions/{id}` | `ADMIN` (tất cả), `EMPLOYEE` (chỉ mã đang áp dụng) | Xem chi tiết khuyến mãi |
| `POST` | `/admin/promotions` | `ADMIN` (chỉ Admin) | Tạo chương trình, coupon khởi tạo và điều kiện |
| `PUT` | `/admin/promotions/{id}` | `ADMIN` (chỉ Admin) | Cập nhật chương trình và điều kiện |
| `PATCH` | `/admin/promotions/{id}/status` | `ADMIN` (chỉ Admin) | Kích hoạt / tạm dừng chương trình |
| `POST` | `/admin/promotions/{id}/coupons` | `ADMIN` (chỉ Admin) | Thêm mã coupon vào chương trình |
| `PATCH` | `/admin/coupons/{couponId}/status` | `ADMIN` (chỉ Admin) | Kích hoạt / tạm dừng riêng từng mã coupon |

## 3. Service cho M04/M06 (`App\Modules\Promotions\Services\CouponCalculator`)
- `discountFor(?string $code, float $subtotal, ?int $userId = null, array $items = []): float`
- `evaluate(?string $code, float $subtotal, ?int $userId = null, array $items = []): array`
- `reserveForOrder(string $code, Order $order, float $subtotal, ?int $userId = null, array $items = []): CouponUsage`
- `releaseForOrder(Order $order): bool`

## 4. Ghi chú tích hợp với M04/M06 (TV3 — Huyền)
- Ở Frontend (`Checkout.tsx`): nhúng component `frontend/src/modules/promotions/components/CouponChecker.tsx` để khách bấm kiểm tra mã (`POST /api/v1/coupons/validate`) và xem số tiền giảm / lý do từ chối ngay trước khi đặt.
- Ở Backend (`CheckoutController.php`): khi có `coupon_code`, dùng `evaluate()` (báo `422` nếu mã không hợp lệ) và gọi `reserveForOrder()` sau khi tạo đơn; khi hủy đơn ở `OrderController::cancelMyOrder()`, gọi `releaseForOrder($order)`.
