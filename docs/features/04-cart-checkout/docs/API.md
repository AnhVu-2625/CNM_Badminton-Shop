# M04 — Hợp đồng API giỏ hàng và đặt hàng

Tiền tố `/api/v1`. Mọi số tiền trong giỏ là số nguyên VND do Backend tính.

## Ai được làm gì

| Actor | Giỏ hàng | Đặt hàng |
|---|---|---|
| Khách vãng lai | Giỏ tạm, nhận diện bằng header `X-Cart-Token` | 401, phải đăng nhập |
| Khách hàng | Giỏ tài khoản, nhận diện bằng Bearer token | Được |
| Nhân viên, Admin | `GET /cart` trả giỏ rỗng; thao tác ghi trả 403 | 403 |
| Tài khoản bị khóa | 403 | 403 |

Bán tại quầy (`/admin/counter/*`) dành cho Admin và nhân viên có quyền `use_pos`.

## Endpoint

| Method | Đường dẫn | Nội dung |
|---|---|---|
| GET | `/cart` | Xem giỏ. Không ghi database khi giỏ chưa có gì |
| POST | `/cart/items` | `{variant_id, quantity?}`, cộng dồn nếu đã có |
| PATCH | `/cart/items/{id}` | `{quantity}` từ 1 đến 99 |
| DELETE | `/cart/items/{id}` | Bỏ một dòng |
| DELETE | `/cart` | Xóa toàn bộ dòng (route mới) |
| GET | `/checkout?coupon_code=&variant_ids[]=` | Xem trước: giỏ, tổng tiền, mã giảm giá, mã gợi ý (`offers`), địa chỉ đã lưu, phương thức thanh toán (route mới) |
| POST | `/checkout` | Đặt hàng |
| GET | `/admin/counter/products?q=` | Phân loại đang bán để chọn tại quầy, tối đa 24 dòng. Tìm theo tên, phân loại, SKU, phải khớp mọi từ (route mới) |
| POST | `/admin/counter/orders` | Tạo đơn tại quầy (route mới) |

Phản hồi giỏ: `{data: {id, items[], summary}, cart_token, merged_lines}`.

- `items[]`: `quantity`, `unit_price` (giá hiện tại), `previous_price` (giá lúc thêm, chỉ có khi giá đã đổi), `line_total`, `max_quantity`, `issue` (`unavailable`, `out_of_stock`, `insufficient_stock` hoặc `null`), `issue_message`, `variant.product`.
- `summary`: `subtotal`, `discount`, `shipping_fee`, `total`, `free_shipping_remaining`, `item_count`, `has_issues`.

### Mã gợi ý và giờ vàng

`GET /checkout` trả `offers[]`, mã dùng được đứng trước, giảm nhiều nhất lên đầu:

- `state`: `ready` (dùng được ngay), `locked` (cần mua thêm `missing` đồng), `upcoming` (chưa đến giờ vàng).
- `code`, `name`, `percent`, `discount` (số tiền giảm), `min_order`.
- `golden_hour`: `null` hoặc `{hours, is_open, starts, closes_in}`. `closes_in` là số giây còn lại.

Mã khách không thể dùng (đã dùng, hết lượt, chỉ dành cho khách mới) không xuất hiện trong danh sách.

Hai loại điều kiện trong bảng `promotion_conditions` do M04 kiểm tra:

| `condition_type` | `condition_value` | Ý nghĩa |
|---|---|---|
| `time_window` | `{"from": "19:00", "to": "22:00", "days": [6, 7]}` | Chỉ dùng trong khung giờ Việt Nam. `days` từ 1 (thứ hai) đến 7, bỏ trống là mọi ngày. Khung giờ được qua nửa đêm. Mỗi tài khoản dùng một lần trong mỗi khung giờ |
| `unlisted` | không cần | Mã vẫn dùng được khi nhập tay nhưng không được gợi ý |

Giờ vàng được kiểm tra lại lúc đặt hàng, ngoài giờ trả 422 `COUPON_INVALID`. Mã mẫu: `GIOVANG50` (19:00–22:00), `TRUA30` (11:00–13:00), `SMASH100` (đơn từ 2.000.000₫).

### POST /checkout

```json
{
  "address_id": 3,
  "customer_name": "Nguyễn Văn A",
  "customer_phone": "0901234567",
  "customer_email": "a@example.com",
  "shipping_address": {"line1": "12 Lê Lợi", "ward": "Bến Thành", "city": "TP. Hồ Chí Minh"},
  "save_address": true,
  "payment_method": "cod",
  "coupon_code": "BADMINTON10",
  "note": "Giao sau 18 giờ",
  "expected_total": 1224000
}
```

- Gửi `address_id`, hoặc bộ `customer_name`, `customer_phone`, `shipping_address`.
- `variant_ids` (tùy chọn, 1–200 mã phân loại): chỉ đặt các phân loại này trong giỏ, phần còn lại giữ nguyên. Không gửi thì đặt cả giỏ. Mã không có trong giỏ bị bỏ qua, không còn mã nào thì trả 422 `CART_EMPTY`.
- Hàng đặt luôn lấy từ giỏ trên server. `items`, `total`, `payment_status` gửi từ trình duyệt bị bỏ qua.
- `expected_total` là số tiền khách đang nhìn thấy. Chỉ dùng để so sánh, không dùng để tính tiền.
- Header `Idempotency-Key` (8–64 ký tự): gửi lại cùng khóa trả về đúng đơn cũ với mã 200, đơn mới là 201.

### POST /admin/counter/orders

```json
{
  "items": [{"variant_id": 5, "quantity": 2}],
  "payment_method": "pos_cash",
  "customer_name": null,
  "customer_phone": null,
  "note": null,
  "expected_total": 6980000
}
```

- `payment_method` là `pos_cash` hoặc `pos_transfer`. Nhân viên xác nhận đã nhận tiền trước khi gửi.
- Đơn tạo ra ở trạng thái `completed`, `payment_status = paid`, `source = pos`, tính vào doanh thu ngay. Không có phí vận chuyển và không dùng mã giảm giá.
- Giá lấy từ server, trừ tồn và ghi `stock_transactions` trong cùng transaction. Lịch sử đơn ghi `sold_at_counter` kèm người bán.
- Không nhập tên thì lưu là "Khách lẻ". Đơn không gắn với tài khoản khách hàng.
- `Idempotency-Key` và `expected_total` hoạt động như `POST /checkout`.
- Lỗi: 403 `PERMISSION_DENIED`, `ACCOUNT_LOCKED`; 409 `INSUFFICIENT_STOCK`, `VARIANT_UNAVAILABLE`, `TOTAL_CHANGED`.
- Đơn tại quầy đã hoàn thành nên chưa hủy hay trả hàng được trên hệ thống (đổi trả nằm ngoài phiên bản đầu).

### Mã lỗi (`code`)

| HTTP | `code` | Ý nghĩa |
|---|---|---|
| 422 | `INSUFFICIENT_STOCK`, `VARIANT_UNAVAILABLE` | Vượt tồn / đã ngừng bán khi thêm, sửa giỏ |
| 422 | `CART_EMPTY`, `COUPON_INVALID`, `ADDRESS_NOT_FOUND`, `PAYMENT_UNAVAILABLE` | Không đặt được, `message` nêu lý do |
| 409 | `CART_CHANGED` | Có dòng hết hàng/thiếu hàng/ngừng bán, chi tiết trong `details` |
| 409 | `TOTAL_CHANGED` | Tổng tiền khác số khách đã xem |
| 403 | `CUSTOMER_ONLY`, `ACCOUNT_LOCKED` | Sai vai trò / bị khóa |
| 404 | `ITEM_NOT_FOUND`, `CART_NOT_FOUND` | Dòng hoặc giỏ không thuộc người gọi |

## Quy tắc nghiệp vụ

- **Gộp giỏ:** request giỏ hàng đầu tiên sau đăng nhập có cả Bearer token và `X-Cart-Token`, Backend gộp rồi xóa giỏ tạm nên không gộp hai lần. Số lượng cộng dồn; vượt tồn thì báo ở dòng đó, không tự cắt.
- **Mã giảm giá:** mỗi tài khoản dùng một mã một lần, tính trên các đơn chưa hủy; hủy đơn thì được dùng lại. Chương trình có điều kiện `new_customer` trong `promotion_conditions` (như "Chào khách mới") chỉ dành cho tài khoản chưa có đơn nào.
- **Phương thức thanh toán:** `cod` (tiền mặt khi nhận), `bank_transfer` (chuyển khoản), `stripe` (thẻ, chờ M05). Chuyển khoản chỉ mở khi có đủ ba biến môi trường `BANK_TRANSFER_BANK`, `BANK_TRANSFER_ACCOUNT_NUMBER`, `BANK_TRANSFER_ACCOUNT_NAME`. Phản hồi đặt hàng kèm `bank_transfer`: tài khoản, số tiền, nội dung (mã đơn), hạn chuyển.
- **Hai người mua món cuối cùng:** thêm vào giỏ không giữ hàng, ai đặt trước thì được. Dòng tồn kho bị khóa khi đặt nên người sau nhận 409 `CART_CHANGED`, không tạo đơn, giỏ giữ nguyên.
- **Phí vận chuyển:** 30.000₫, miễn phí khi tạm tính từ 1.000.000₫.
- **Đặt hàng** chạy trong một transaction: khóa giỏ → khóa tồn theo thứ tự id → khóa mã giảm giá → tính tiền → tạo đơn → trừ tồn và ghi `stock_transactions` → tăng lượt dùng mã → xóa giỏ. Lỗi ở bước nào thì hoàn tác toàn bộ.
- **Tồn bán được** = `quantity - reserved_quantity`. Trừ tồn khi tạo đơn cho mọi phương thức, theo đặc tả Module 7.
- **Hủy đơn** gọi `CheckoutService::release()`: hoàn tồn theo sổ kho và trả lượt dùng mã, chỉ một lần. Hàm tự khóa dòng đơn nên gọi lặp (ví dụ webhook đến hai lần) không hoàn thêm. Ai được hủy và khi nào: xem hợp đồng M06.
- **Địa chỉ và giá** được sao chép vào đơn, sửa sổ địa chỉ hay giá sản phẩm sau này không đổi đơn cũ.

## Schema mới

Migration `2026_12_21_100000_enforce_one_cart_per_user_and_add_checkout_attempts`:

- `carts.user_id` là duy nhất. Giỏ trùng có sẵn được gộp trước khi thêm ràng buộc.
- Bảng `checkout_attempts(user_id, idempotency_key, order_id)`, duy nhất theo `(user_id, idempotency_key)`.

Migration `2026_12_21_130000_limit_welcome_promotion_to_new_customers`: thêm điều kiện `new_customer` cho chương trình "Chào khách mới" có sẵn.

Sau khi pull: `docker compose --profile tools run --rm php php artisan migrate --force`.

## Điểm nối cho module khác

| Module | Cách nối |
|---|---|
| M01 (Mỹ) | Không cần gọi gì để gộp giỏ. Khách vãng lai thêm hàng được nhưng mở `/cart` thì bị chuyển sang `/login?next=/cart`; Login đọc `next` để đưa khách quay lại, không có `next` thì về trang chủ. Địa chỉ đọc/ghi qua `customer_addresses` |
| M05 (Thu) | Đặt tên route tạo phiên Stripe là `payments.stripe.session` và có `STRIPE_SECRET` thì lựa chọn Stripe tự mở. Đơn Stripe tạo ở `payment_status = pending`, tồn đã trừ; hết hạn thanh toán gọi `CheckoutService::release()` |
| M08 (Thu) | Số tiền giảm lấy từ `CouponCalculator`; M04 kiểm tra thêm hạn mức, một lần mỗi tài khoản, điều kiện `new_customer` và tăng/trả `used_count` |
| M11 (Mỹ) | Lắng nghe sự kiện `App\Modules\CartCheckout\Events\OrderPlaced`, phát một lần sau khi đơn đã lưu. Lỗi gửi mail không làm hỏng đơn |
| M14 (Vũ) | `cart_items` đang duy nhất theo `(cart_id, variant_id)`. Cần thống nhất schema trước khi thêm căng cước theo dòng |
