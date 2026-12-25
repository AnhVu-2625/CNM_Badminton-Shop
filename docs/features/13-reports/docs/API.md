# M13 — Hợp đồng API thống kê và báo cáo

Tiền tố `/api/v1`. Mọi route đều cần đăng nhập.

## Ai được làm gì

| Actor | Tổng quan | Báo cáo và xuất CSV |
|---|---|---|
| Khách vãng lai | 401 | 401 |
| Khách hàng | 403 | 403 |
| Nhân viên | Chỉ công việc của mình, không có doanh thu | 403 `ADMIN_ONLY` |
| Admin | Toàn shop | Có |
| Tài khoản bị khóa | 403 `ACCOUNT_LOCKED` | 403 `ACCOUNT_LOCKED` |

Báo cáo xét vai trò Admin, không xét permission `view_reports`, vì đặc tả chỉ cho Admin xem.

## Quy tắc tính

- **Doanh thu** = `total` của đơn `completed` và `payment_status = paid`. Không phải lợi nhuận.
- **Ngày của doanh thu** là ngày hoàn thành (`completed_at`). Đơn cũ chưa có `completed_at` dùng ngày đặt.
- **Hủy, trả hàng, hoàn tiền** không tính. Đơn hoàn tiền sau khi hoàn thành bị rút khỏi doanh thu của ngày hoàn thành.
- **Hoàn một phần** chưa tính vào doanh thu và được liệt kê riêng, vì database chưa lưu số tiền đã hoàn (chờ M05).
- **Số đơn** đếm theo ngày đặt, gồm mọi trạng thái.
- **Bán chạy** lấy từ đúng các đơn tính doanh thu. Tiền hàng là trước mã giảm giá.
- **Tồn** là số hiện tại. Chỉ cột nhập, xuất tính theo kỳ, lấy từ `stock_transactions`.
- **Sắp hết** khi `quantity - reserved_quantity <= min_stock`, chỉ xét hàng còn bán.
- **Ngày** bắt đầu lúc 00:00 giờ Việt Nam. Database lưu UTC.

## Endpoint

| Method | Đường dẫn | Nội dung |
|---|---|---|
| GET | `/admin/dashboard/stats` | Nội dung theo `role`: `admin` hoặc `staff` |
| GET | `/admin/reports/sales?from=&to=` | Doanh thu, chuỗi ngày/tháng, đơn theo trạng thái, 10 sản phẩm bán chạy |
| GET | `/admin/reports/stock?from=&to=&low=1&page=&per_page=` | Tồn từng phân loại, kèm `low_count` |
| GET | `/admin/reports/export?type=&from=&to=` | CSV: `revenue` (mặc định), `orders`, `products`, `stock`. Tối đa 30 lần/phút |

`from`, `to` dạng `YYYY-MM-DD`. Bỏ trống là 30 ngày gần nhất, tối đa 366 ngày, sai thì 422. Trên 62 ngày, chuỗi gộp theo tháng (`period.group = month`).

### Tổng quan

- **Admin:** `today`, `month` (doanh thu, chuỗi ngày), `top_products`, `orders` (`new`, `awaiting_transfer`, `cancel_requests`, `needs_refund`, `unassigned`, `list`), `low_stock`, `approvals`.
- **Nhân viên:** `orders` (`new`, `mine`, `awaiting_transfer`, `cancel_requests`, `list`), `low_stock`, `approvals` (chỉ yêu cầu của mình). Phần nào thiếu quyền `manage_orders`, `manage_inventory`, `manage_products` thì trả `null`.
- Đơn Stripe, chuyển khoản chưa thanh toán không nằm trong số đơn cần xử lý. Đơn chuyển khoản chờ nhận tiền đếm riêng ở `awaiting_transfer`.
- Mỗi số đếm dùng chung cách lọc với `GET /admin/orders?queue=` của M06, xem [liên kết M04, M06, M13](../../06-orders/docs/INTEGRATION-M04-M06-M13.md).

Endpoint này đã có từ trước nhưng cấu trúc trả về thay đổi. Trước đây nhân viên cũng nhận được doanh thu toàn shop.

### CSV

UTF-8 có BOM để Excel đọc tiếng Việt. Đọc 500 đơn mỗi lượt và gửi dần. Ô chữ bắt đầu bằng `=`, `+`, `-`, `@` được thêm dấu `'` để Excel không chạy thành công thức. Tổng cột "Tính vào doanh thu" bằng đúng doanh thu trên trang.

## Schema mới

Migration `2026_12_21_120000_add_report_indexes`: chỉ mục cho `orders.completed_at` và `order_items.order_id`. Không thêm bảng.

Sau khi pull: `docker compose --profile tools run --rm php php artisan migrate --force`.

## Điểm nối cho module khác

| Module | Cần phối hợp |
|---|---|
| M05 (Thu) | Hoàn tiền toàn bộ thì đặt `payment_status = refunded`. Nếu có hoàn một phần, cần lưu số tiền đã hoàn để trừ vào doanh thu |
| M07 (Thu) | Ghi `stock_transactions.quantity` dương khi nhập, âm khi xuất. Loại `reserve`, `release` không tính là nhập xuất |
| Layout chung (Mỹ) | Thêm mục "Báo cáo" (`/admin/reports`, chỉ Admin) vào menu `AdminLayout`. Hiện vào từ nút "Xem báo cáo" ở trang Tổng quan |
