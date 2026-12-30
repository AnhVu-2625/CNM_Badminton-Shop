# Merge TV2, TV3, TV5 — 30/12/2026

Ghép các cập nhật mới vào `main` từ nền `ced343a`:

| Thành viên | Nhánh nguồn | Commit |
| --- | --- | --- |
| TV2 — Vũ | AnhVu_M03-M14 | d5b5b29 |
| TV3 — Huyền | feature/tv3-modules | ce1c5f4 |
| TV5 — Quốc | feature/tv5-modules | 5d4f122 |

## Phạm vi và cách ghép

- TV2: quy trình đề xuất, so sánh, duyệt/từ chối, hủy, gửi lại, lịch sử và màn nhân viên quản lý sản phẩm. Nhân viên cần quyền `manage_products`, nhập lý do và không gửi tồn kho/trạng thái trong đề xuất.
- TV3: chọn sản phẩm để thanh toán, giữ các món chưa chọn trong giỏ; khuyến mãi giờ vàng; xử lý đơn giao trễ; giao diện giỏ hàng, đơn hàng và báo cáo.
- TV5: danh mục/sản phẩm, ảnh/video tải lên, đánh giá và chatbot. Giữ trình quản trị nhiều biến thể và chức năng tải media mới của TV5.
- Các thay đổi ngoài module của TV3 được đối chiếu với chủ module, giữ bản Catalog của TV5 và Inventory của TV4. Bộ hàm tính tồn khả dụng mà giỏ hàng cần được đặt trong module CartCheckout.
- Giữ tích hợp căng cước trong giỏ/đơn, cả khi hoàn tác xóa giỏ; khóa tồn kho cho các món được chọn và vật tư căng cước; giữ cơ chế dự trữ/hoàn kho Stripe và giải phóng lượt dùng mã giảm giá.
- Giữ ảnh sản phẩm khi đề xuất được duyệt qua ProductImageService của TV5. Tồn kho và mã biến thể hiện hữu được giữ nguyên. Đề xuất cũ đang chờ có bộ xử lý tương thích với hợp đồng trước khi merge.
- M01, M10, M11 của Mỹ và M05, M07, M08 của Thu không thay đổi source module. Các phần giao diện dùng chung đã làm trước khi merge được khôi phục; form Catalog dùng bản mới của TV5 để giữ chức năng tải media và nhiều biến thể.
- Proxy `/storage` của Vite lấy cổng từ `VITE_API_URL` để media local chạy đúng khi API ở cổng 8001.

## Xác minh

- TypeScript và production build: đạt; còn cảnh báo bundle chính lớn hơn 500 kB.
- Frontend: 73/73 kiểm thử đạt.
- Chrome: 20 lượt mở trang ở 390 và 1440 px; không tràn ngang, không lỗi JavaScript hoặc HTTP 5xx. Bao gồm trang chủ, sản phẩm, giỏ, checkout, đơn/đánh giá khách, sản phẩm nhân viên, yêu cầu của tôi và trang quản trị sản phẩm/duyệt/đơn/báo cáo. Đây là kiểm tra hiển thị và phản hồi trang, không phải thao tác mua hàng thật.
- Backend: lượt tổng chạy 312 kiểm thử, 4.524 assertions; có một kiểm thử Catalog dùng fixture chưa có biến thể đang bán và URL cố định theo hợp đồng cũ. Sau khi sửa fixture/URL, chạy lại toàn bộ nhóm Catalog và ProductApprovals đạt 32/32, 499 assertions, gồm một kiểm thử tương thích đề xuất cũ mới bổ sung. Tổng cộng 313 trường hợp khác nhau được xác minh qua lượt tổng và lượt chạy lại; không còn lỗi kiểm thử chưa xử lý. Database kiểm thử PostgreSQL tách riêng, không dùng database local.
- Không reset hay seed lại database local hoặc production. Các kiểm thử gửi thư dùng mailer giả; không gửi OTP hay tạo giao dịch thật trong lượt merge này.

[Kết quả trình duyệt](browser-results.json) · [Kết quả kiểm thử chạy lại](backend-rerun.log). Nguồn commit đầy đủ: [manifest](../../../config/team-integration-2026-12-30.json).

## Kiểm tra cấu hình dịch vụ thật

[Kết quả đối chiếu cấu hình](CONFIGURATION.md) phân biệt các kiểm thử giả lập đã đạt với khóa API, tài khoản ngân hàng, lưu media và lịch chạy còn cần bổ sung ở môi trường thật. Không coi kết quả kiểm thử tích hợp là xác nhận toàn bộ dịch vụ ngoài đã hoạt động.
