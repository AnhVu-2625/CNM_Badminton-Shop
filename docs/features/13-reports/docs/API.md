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
| GET | `/admin/reports/sales?from=&to=` | Doanh thu, so với kỳ trước, 6 tuần gần nhất, chuỗi ngày/tháng, đơn theo trạng thái, khung giờ đặt, nơi giao, xếp hạng sản phẩm |
| GET | `/admin/reports/stock?from=&to=&low=1&page=&per_page=` | Tồn từng phân loại, kèm `low_count` |
| GET | `/admin/reports/export?type=&from=&to=` | CSV: `revenue` (mặc định), `orders`, `products`, `stock`. Tối đa 30 lần/phút |

`from`, `to` dạng `YYYY-MM-DD`. Bỏ trống là 30 ngày gần nhất, tối đa 366 ngày, sai thì 422. Trên 62 ngày, chuỗi gộp theo tháng (`period.group = month`).

### Báo cáo bán hàng

`GET /admin/reports/sales` trả về `period`, `revenue`, `series`, `orders`, `top_products` và các phần sau:

- **`previous`**: kỳ có cùng số ngày, kết thúc ngay trước `from`, kèm `revenue` cùng cấu trúc.
- **`weeks`**: 6 tuần (thứ hai đến chủ nhật) tính tới `to`, gồm `from`, `to`, `revenue`, `orders`. Không phụ thuộc `from`. Tuần cuối có thể chưa đủ 7 ngày.
- **`rush_hours`**: 4 hàng (trước 11 giờ, 11 đến 14, 14 đến 18, sau 18 giờ), mỗi hàng 7 số từ thứ hai đến chủ nhật. Đếm mọi đơn đặt trong kỳ, theo giờ Việt Nam.
- **`delivery`**: `court` là đơn online có `shipping_address.line2 = "Sân cầu lông"` (M04 ghi khi khách chọn giao tới sân), `home` là đơn online còn lại.
- **`orders.by_payment`**: số đơn theo `payment_method`, nhiều nhất trước.
- **`leaders`**: sản phẩm có tiền hàng cao nhất, tối đa 4 của nhóm `gear` (vợt, giày) và 4 của nhóm `other`. Kèm `sku`, `previous_sales` và `stock` (`sellable`, `variants`, `low` là số phân loại sắp hết; `null` nếu sản phẩm đã xóa).

Hệ thống chưa lưu dữ liệu đan vợt (mức căng, loại cước) và mục tiêu doanh thu, nên báo cáo không có các số này.

### Tổng quan

- **Admin:** `today`, `month` (doanh thu, chuỗi ngày), `top_products`, `orders` (`new`, `awaiting_transfer`, `cancel_requests`, `needs_refund`, `unassigned`, `list`), `low_stock`, `approvals`.
- **Nhân viên:** `orders` (`new`, `mine`, `awaiting_transfer`, `cancel_requests`, `list`), `low_stock`, `approvals` (chỉ yêu cầu của mình). Phần nào thiếu quyền `manage_orders`, `manage_inventory`, `manage_products` thì trả `null`.
- **`yesterday.revenue`** (chỉ Admin): doanh thu cả ngày hôm qua, để so với hôm nay.
- **`orders.delivery`**: `waiting`, `moving` là số đơn chờ gửi và đang giao; `next` là 4 đơn chờ gửi lâu nhất; `shipping` là 2 đơn gửi đi sớm nhất, kèm `carrier`, `tracking_code`.
- **`activity`**: 8 hoạt động mới nhất từ lịch sử đơn, đơn mới, nhập xuất và kiểm kho, duyệt sản phẩm. Nhân viên chỉ thấy đơn mình được xem và phần kho nếu có `manage_inventory`; duyệt sản phẩm chỉ Admin thấy.
- **`can_sell`**: người xem được bán tại quầy hay không (quyền `use_pos`).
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
