> Bản xem trước lịch sử ngày 29/12. Sau khi merge TV2/TV3/TV5 ngày 30/12, form quản trị sản phẩm và tải ảnh/video dùng bản mới của TV5. Xem kết quả hiện tại tại [biên bản merge](../merge-tv235-2026-12-30/README.md).

# Làm mới giao diện — 29/12/2026

Bản giao diện đang chạy tại http://localhost:5175. Thay đổi trong frontend và lớp giao diện dùng chung; không sửa backend hoặc luồng nghiệp vụ M01/M10/M11. Cây source frontend của ba module Mỹ giữ nguyên, diện mạo đồng bộ qua stylesheet dùng chung.

## Thiết kế và lược bỏ

- Dùng chung nền sáng, xanh teal và xanh đậm; thống nhất chữ, khoảng cách, nút, input, bảng, trạng thái, hộp thoại và focus bàn phím.
- Header sáng, tìm kiếm gọn, menu tài khoản gom hồ sơ/đơn/đánh giá/quản trị/đăng xuất. Menu đóng bằng Escape hoặc bấm ra ngoài.
- Bỏ thanh người dùng lặp dưới header, nút đăng xuất riêng ở header, banner mua hàng lặp cuối mỗi trang, khẩu hiệu tiếng Anh và thông tin liên hệ giả ở footer.
- Trang chủ giữ hero, danh mục, sản phẩm, lợi ích và thông tin cửa hàng; bỏ các khối quảng bá/lời mời mua lặp, mã ưu đãi cố định và dải tên thương hiệu trang trí.
- Thẻ sản phẩm chỉ gắn nhãn khi nổi bật; giữ giá, tình trạng và đường dẫn chi tiết.
- Sidebar quản trị sắp theo Cửa hàng / Vận hành / Quản lý; bổ sung lối vào Bán tại quầy, giữ phân vai trò. Điều hướng tài khoản cũ bị lặp được ẩn trong khung quản trị; hồ sơ vẫn mở từ thẻ tài khoản sidebar.
- Form sản phẩm chuyển vào hộp thoại, có nhãn luôn hiển thị, hủy/đóng bằng bàn phím, hiện lỗi trong form. Danh sách không bị form chiếm chỗ; trạng thái hiển thị tiếng Việt.
- Bỏ CSS cũ ép mọi trang có form về chiều rộng 620 px, tránh làm trang danh sách sản phẩm bị hẹp. Sửa tương phản tiêu đề hồ sơ và co giãn trên mobile.
- Giỏ hàng, thanh toán, đơn hàng, tài khoản, tiện ích, báo cáo, kho, khuyến mãi, email và đánh giá cùng dùng nền, biểu mẫu và bảng thống nhất.

## Kiểm tra

- TypeScript + production build: đạt. Còn cảnh báo bundle chính lớn hơn 500 kB.
- Frontend: 63/63 kiểm thử đạt.
- Chrome: 53 kiểm tra trên 45 lượt mở trang, thêm 12 kiểm tra sau tinh chỉnh. Desktop 1440 px, mobile 390 px; không tràn chiều ngang trang, không lỗi JavaScript chưa bắt hoặc HTTP 5xx trong lượt kiểm tra.
- Đã kiểm tra menu khách và quản trị, Escape, phân vai trò, form sửa sản phẩm điền sẵn và đóng không lưu. Không tạo giao dịch, sửa dữ liệu sản phẩm hoặc gửi email thử trong lượt kiểm tra giao diện.
- Không triển khai Render hoặc push thay đổi giao diện trong lượt này; bản local để xem trước.

[Kết quả chi tiết](browser-checks.json) · [Trang chủ](home.png) · [Cửa hàng](products.png) · [Sản phẩm quản trị](admin-products.png) · [Form desktop](product-editor-desktop.png) · [Form mobile](product-editor-mobile.png) · [Menu mobile](admin-menu-mobile.png).

Chạy lại kiểm tra frontend từ thư mục gốc:

```sh
node --test frontend/src/modules/*/tests/*.test.mjs
npm --prefix frontend run build
```
