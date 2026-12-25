# Liên kết M04 — M06 — M13

Đặt hàng (M04) tạo đơn, M06 xử lý đơn, M13 thống kê. Tài liệu này ghi các điểm nối và bộ test liên module.

## Luồng dữ liệu

| Từ | Sang | Nội dung |
|---|---|---|
| M04 `CheckoutService::place()` | M06 `orders`, `order_items` | Tạo đơn, chụp lại tên, giá, địa chỉ; trừ tồn; tính lượt mã |
| M06 `OrderWorkflow` | M04 `CheckoutService::release()` | Hủy đơn thì trả tồn và lượt mã đúng một lần |
| M06 `UnpaidOrders` | M04, M06, M13 | Đơn chuyển khoản quá 24 giờ tự hủy khi mở giỏ, đặt hàng, đơn hàng, tổng quan hoặc báo cáo |
| M06 `ListOrdersRequest::queue()` | M13 `DashboardReport` | Tổng quan và danh sách đơn dùng chung một cách lọc, nên số đếm luôn khớp trang mở ra |
| M06 `status`, `payment_status`, `completed_at` | M13 `SalesReport` | Doanh thu chỉ gồm đơn hoàn thành và đã trả tiền |
| M06 chi tiết đơn, "Mua lại" | M04 giỏ hàng | Thêm lại từng món, nêu lý do món không thêm được |
| M13 báo cáo | M06 danh sách đơn | Bấm trạng thái để mở đúng các đơn trong kỳ |

## Đơn ở từng giai đoạn

| Tình huống | Trạng thái | Doanh thu | Tồn |
|---|---|---|---|
| Mới đặt, đã xác nhận, đang giao | `pending`, `confirmed`, `shipping` | Không | Đã trừ |
| Giao thành công | `completed` | Có, theo ngày hoàn thành | Đã trừ |
| Khách hủy ngay, shop hủy, giao thất bại, duyệt yêu cầu hủy | `cancelled` | Không | Đã trả |
| Từ chối yêu cầu hủy rồi giao xong | `completed` | Có | Đã trừ |
| Chuyển khoản quá hạn | `cancelled` | Không | Đã trả |
| Đã trả tiền rồi hủy | `cancelled`, `needs_refund` | Không, nằm ở "chưa hoàn tiền" | Đã trả |
| Admin ghi nhận hoàn chuyển khoản | `cancelled`, `refunded` | Không, nằm ở "đã hoàn tiền" | Không đổi |

## Test case

File: `backend/app/Modules/Orders/Tests/Feature/OrderIntegrationTest.php`, 46 test, gọi qua API.

| Mã | Nội dung |
|---|---|
| LK-01 | Tổng tiền ở bước đặt hàng, đơn hàng và doanh thu bằng nhau, có mã giảm giá và phí giao |
| LK-02 | 16 giai đoạn của đơn COD và chuyển khoản: trạng thái, doanh thu, tồn, số trên tổng quan |
| LK-03 | Chuyển khoản quá hạn: 11 trang đều tự hủy đúng một lần; món cuối và mã giảm giá dùng lại được |
| LK-04 | Tiền đến muộn, hoàn tiền, sai quyền, hoàn hai lần, đơn không được hoàn tay |
| LK-05 | Mọi số trên tổng quan và báo cáo khớp danh sách đơn mở ra |
| LK-06 | Nhân viên bị khóa, xóa, đổi vai trò, mất quyền; khách bị khóa hoặc xóa |
| LK-07 | Sản phẩm đổi tên, đổi giá, ngừng bán; mua lại khi thiếu hàng |
| LK-08 | Nhập, xuất trong báo cáo tồn và cảnh báo sắp hết theo đơn bán, đơn hủy |
| LK-09 | Đặt trước nửa đêm, hoàn thành sau nửa đêm giờ Việt Nam |
| LK-10 | Gửi trùng, hoàn thành hai lần, listener bị lỗi |

## Kết quả ngày 22/12/2026

- Backend trên PostgreSQL 17, database tạm riêng: M04 47, M06 71 (gồm 46 test liên module), M13 19. Tổng 137 test đạt.
- Frontend: 30 test và build đạt.
- Trình duyệt với API thật và PostgreSQL: khách, nhân viên, Admin đi hết các liên kết trên; không tràn ngang ở 390 và 768px.

## Chưa nối được

Thanh toán và hoàn tiền Stripe (M05), email (M11), đơn căng cước (M14) chưa có Backend.
