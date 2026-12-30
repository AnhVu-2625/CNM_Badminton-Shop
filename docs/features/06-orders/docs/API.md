# M06 — Hợp đồng API đơn hàng

Tiền tố `/api/v1`. Mọi route đều cần đăng nhập.

## Ai được làm gì

| Actor | Quyền |
|---|---|
| Khách vãng lai | 401 ở mọi route |
| Khách hàng | Xem và hủy đơn của mình. Đơn người khác trả 404. Route quản trị trả 403 |
| Nhân viên có quyền `manage_orders` | Đơn được phân công cho mình và đơn chưa ai nhận. Đơn của người khác trả 403 |
| Nhân viên không có `manage_orders` | 403 |
| Admin | Mọi đơn, phân công lại, hủy đơn đang giao |
| Tài khoản bị khóa | 403 dù còn token |

## Trạng thái

Đơn trễ hạn (`late` nêu lý do, `null` khi đúng hạn): chờ xác nhận quá 24 giờ, đã xác nhận nhưng chưa gửi quá 24 giờ, đang giao quá 5 ngày, hoặc giao 3 lần không thành công. Đơn chờ khách thanh toán không tính là trễ.

| Từ | Sang được | Ai | Điều kiện |
|---|---|---|---|
| `pending` | `confirmed` | Nhân viên, Admin | Đơn Stripe, chuyển khoản phải đã thanh toán |
| `confirmed` | `shipping` | Nhân viên, Admin | Có đơn vị vận chuyển |
| `shipping` | `completed` | Nhân viên, Admin | COD tự ghi nhận `paid` |
| `pending`, `confirmed` | `cancelled` | Nhân viên, Admin | Có lý do |
| `shipping` | `cancelled` | Chỉ Admin | Có lý do, dùng khi giao không thành công |

- "Chờ thanh toán" là `pending` của đơn Stripe hoặc chuyển khoản chưa trả tiền (`awaiting_payment = true`).
- Đơn chuyển khoản chưa trả tiền sau 24 giờ tự hủy và hoàn tồn. Chưa có scheduler nên việc này chạy khi có người mở giỏ, đặt hàng, danh sách đơn, tổng quan hoặc báo cáo, tối đa mỗi phút một lần. Riêng trang chi tiết đơn luôn kiểm tra ngay.
- `processing` và `returned` còn trong database cũ nhưng không chuyển vào được nữa. Đổi trả nằm ngoài phiên bản đầu (mục E của đặc tả).
- Đang có yêu cầu hủy thì phải trả lời trước, mọi chuyển trạng thái khác trả 409.

**Khách hủy đơn** (`cancel` trong phản hồi):

| Giá trị | Khi nào | Kết quả |
|---|---|---|
| `now` | Chờ xác nhận, chưa trả tiền | Hủy ngay |
| `request` | Đã xác nhận, hoặc đã trả tiền | Gửi yêu cầu kèm lý do, shop duyệt |
| `requested` | Đã gửi yêu cầu | Chờ shop |
| `null` | Đang giao, hoàn thành, đã hủy | Không hủy được |

## Endpoint

| Method | Đường dẫn | Nội dung |
|---|---|---|
| GET | `/my/orders?status=&q=&page=` | Đơn của tôi. `q` tìm theo mã đơn hoặc tên sản phẩm, có dấu hay không đều được. Kèm `counts` là số đơn theo trạng thái |
| GET | `/my/orders/{id}` | Chi tiết, vận chuyển, lịch sử |
| POST | `/my/orders/{id}/cancel` | `{reason?}`, hủy ngay hoặc gửi yêu cầu |
| GET | `/admin/orders` | Lọc `status`, `queue` (`open` là mọi đơn đang xử lý được, `late` là đơn trễ hạn, đơn chờ lâu nhất lên đầu, `to_confirm`, `awaiting_transfer`, `cancel_requests`, `needs_refund`, `unassigned`, `mine`, `my_work`), `payment_status`, `source` (`online`, `pos`), `assigned_to`, `q`, `from`, `to`, `page`, `per_page`. Kèm `counts` theo bộ lọc và `summary` (`today`, `to_confirm`, `shipping`, `completed`) không phụ thuộc bộ lọc |
| GET | `/admin/orders/{id}` | Chi tiết. `next` là các trạng thái người gọi được chuyển sang |
| PATCH | `/admin/orders/{id}/status` | `{status, carrier?, tracking_code?, note?}` |
| PATCH | `/admin/orders/{id}/assignee` | `{user_id}`. Nhân viên chỉ tự nhận đơn trống; Admin giao cho bất kỳ ai hoặc `null` (route mới) |
| POST | `/admin/orders/{id}/cancel-request` | `{approve, note}`. Từ chối phải có `note` (route mới) |
| POST | `/admin/orders/{id}/failed-delivery` | `{note, seen_failures?}`, `note` bắt buộc, khách thấy lý do. `seen_failures` là số lần giao hỏng đang hiện trên màn hình, khác thực tế thì 409 `ALREADY_REPORTED`. Chỉ khi đơn đang giao, tối đa 3 lần. Đơn vẫn ở `shipping` (route mới) |
| POST | `/admin/orders/{id}/void` | `{note}` bắt buộc. Chỉ Admin, chỉ đơn bán tại quầy trong ngày. Trả kho, chuyển `refunded`, không còn tính doanh thu. Không được thì 409 `CANNOT_VOID` (route mới) |
| POST | `/admin/orders/{id}/transfer` | `{note?}`. Xác nhận đã nhận tiền chuyển khoản, ghi `payments` và lịch sử. Đơn đã hủy vẫn ghi nhận được, khi đó `needs_refund = true` (route mới) |
| POST | `/admin/orders/{id}/refund` | `{note?}`. Chỉ Admin. Ghi nhận đã hoàn tiền đơn chuyển khoản đã hủy, chuyển `payment_status` sang `refunded` (route mới). Đơn Stripe hoàn qua M05 |
| GET | `/admin/orders/staff` | Admin lấy danh sách nhân viên phân công được (route mới) |

`from`, `to` tính theo ngày Việt Nam. Đơn có `source` là `online` hoặc `pos` (bán tại quầy, tạo qua M04).

### Mã lỗi (`code`)

| HTTP | `code` |
|---|---|
| 403 | `ACCOUNT_LOCKED`, `PERMISSION_DENIED`, `NOT_ASSIGNED`, `ADMIN_ONLY` |
| 404 | `ORDER_NOT_FOUND` |
| 409 | `INVALID_TRANSITION`, `NO_TRANSFER_DUE`, `NO_REFUND_DUE`, `NOT_SHIPPING`, `DELIVERY_LIMIT`, `NO_REQUEST`, `ALREADY_REQUESTED`, `ORDER_CLOSED`, `AMOUNT_LOCKED` |
| 422 | `REASON_REQUIRED`, `CANNOT_CANCEL`, `NOT_ELIGIBLE`, lỗi nhập liệu |

## Quy tắc nghiệp vụ

- `OrderWorkflow` là nơi duy nhất đổi trạng thái. Mỗi lần đổi đều khóa dòng đơn và đọc lại, nên hai người thao tác cùng lúc chỉ một người thành công.
- Hủy đơn gọi `CheckoutService::release()` của M04: hoàn tồn theo sổ kho và trả lượt mã, đúng một lần.
- Nhân viên xử lý đơn chưa ai nhận thì đơn tự gán cho người đó.
- Người phụ trách bị khóa, xóa hoặc mất quyền thì `assignee.available = false` và đơn vào hàng đợi `unassigned` của Admin để giao lại.
- Tiền của đơn đã thanh toán bị khóa ở model `Order`.
- Khách không nhận được tên nhân viên và ghi chú nội bộ. Lý do hủy và lý do từ chối thì khách thấy.

## Schema mới

Migration `2026_12_21_110000_add_processing_fields_and_history_to_orders`:

- `orders`: `assigned_to`, `cancel_requested_at`, `cancel_reason`, `completed_at`.
- Bảng `order_histories(order_id, actor_id, action, from_status, to_status, note, created_at)`.

Sau khi pull: `docker compose --profile tools run --rm php php artisan migrate --force`.

## Điểm nối cho module khác

Liên kết M04, M06, M13: xem [INTEGRATION-M04-M06-M13.md](INTEGRATION-M04-M06-M13.md).

| Module | Cách nối |
|---|---|
| M05 (Thu) | Webhook cập nhật `payment_status = paid`, đơn tự hết "Chờ thanh toán". Đơn `needs_refund = true` là đã hủy nhưng đã trả tiền; hoàn xong đặt `payment_status = refunded`. Có thể nghe sự kiện `OrderStatusChanged` |
| M09 (Quốc) | Quyền đánh giá vẫn dựa vào `status = completed` |
| M10 (Mỹ) | Quyền xử lý đơn lấy từ permission `manage_orders` của vai trò |
| M11 (Mỹ) | Nghe `App\Modules\Orders\Events\OrderStatusChanged($order, $from, $to)`, phát sau khi đã lưu |
| M13 (Huyền) | Doanh thu dùng `payment_status`, `completed_at` |
| M14 (Vũ) | `completed_at` là mốc tính lịch nhắc thay cước. Khi dòng đơn có căng cước, thêm điều kiện "chỉ hủy trước khi xác nhận" vào `OrderWorkflow::customerCancel()` và `nextFor()` |
