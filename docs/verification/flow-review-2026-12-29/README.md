# Kiểm thử luồng sau tích hợp — 29/12/2026

Thực hiện trên `main`, tiếp nối bản tích hợp `aa6e26b`. PostgreSQL 17 và code Linux trong Docker; database kiểm thử riêng, không reset dữ liệu đang sử dụng hoặc database server. Chrome dùng hồ sơ riêng và database giao diện riêng.

## Kết quả

| Kiểm tra | Kết quả |
| --- | --- |
| Backend toàn bộ 14 module và kiểm thử chung | 280/280 đạt, 3.969 assertions, 7 phút 24 giây |
| Frontend unit | 63/63 đạt |
| Frontend TypeScript + production build | Đạt; còn cảnh báo bundle chính lớn hơn 500 kB |
| Oxlint trên các tệp frontend thay đổi | Không có lỗi; 5 cảnh báo set-state-in-effect |
| Chrome desktop và mobile | 11/11 bước đạt, không có lỗi JavaScript không bắt hoặc HTTP 5xx |
| M01/M10/M11 đối chiếu nhánh Mỹ | Không có khác biệt source/test/docs |

[Log backend](backend-tests.txt) · [Kết quả trình duyệt](browser-results.json).

## Luồng nghiệp vụ đã kiểm tra

- Khách xem sản phẩm; checkout chưa đăng nhập bị chặn. Đăng ký yêu cầu OTP, chưa xác minh chưa tạo tài khoản; xác minh đúng rồi gộp giỏ khách.
- Nhân viên đề xuất sản phẩm; Admin duyệt, nhập kho riêng, cấu hình cước; khách mua vợt kèm căng cước và dùng mã giảm giá. Giá, phí, tồn và mã được kiểm tra phía server.
- COD: đặt hàng chống tạo trùng; nhân viên xác nhận → vận chuyển → hoàn tất; thu tiền một lần. Khách chỉ đánh giá sau khi mua; Admin ẩn/duyệt đánh giá. Doanh thu, xuất báo cáo, quyền xem đơn trong chatbot và nhắc thay cước đã đi cùng luồng.
- Email: OTP, welcome, xác nhận đơn, đổi trạng thái, thu tiền và nhắc cước được đưa vào/gửi qua outbox với transport thử nghiệm; không gửi thư thật trong lượt này.
- Stripe: tạo và tái sử dụng một phiên thanh toán; webhook có chữ ký hợp lệ, chống sự kiện trùng, chốt kho đúng một lần; hoàn tiền trả kho đúng một lần.
- Đơn Stripe bỏ dở chưa mở phiên: sau 30 phút trả tồn giữ và lượt mã; chạy lệnh nhiều lần không hoàn lặp. Phiên đã mở tuân theo hạn của phiên. Tiền đến muộn sau hủy được ghi nhận để Admin hoàn tiền, không tự lấy lại hàng đã nhả.
- M03: thêm/sửa/ngừng bán, lịch sử trước/sau, hủy yêu cầu của mình, từ chối có lý do, phân quyền, chống duyệt lặp, phát hiện catalog thay đổi và SKU đã được sử dụng. Biến động nhập kho không làm đề xuất trở nên lỗi thời. Ngừng bán giữ sản phẩm đã có lịch sử đơn.
- Trình duyệt: đăng nhập riêng trang; xem khác biệt, từ chối thiếu lý do và duyệt M03; sửa tên sản phẩm nhiều phiên bản giữ ID, tồn, giá riêng và thương hiệu trống; màn đăng ký và chọn cước không tràn ngang ở 390 px.

## Những thay đổi hoàn thiện

- Dùng `ProductEditor` làm hợp đồng chung cho Catalog và Approval; giao dịch khóa yêu cầu khi quyết định, kiểm tra lại dữ liệu tại thời điểm duyệt. Phiên bản tạo từ đề xuất có tồn bằng 0.
- Trang duyệt có tìm kiếm, bộ lọc, phân trang, chi tiết trước/sau và lịch sử; nhân viên chỉ thấy yêu cầu của mình. Điều hướng thêm Đánh giá và Khách hàng cho đúng vai trò.
- Sửa form Catalog để giữ tất cả phiên bản cùng ID; giá phiên bản tách khỏi giá niêm yết, thương hiệu chưa chọn giữ rỗng. Không đổi dữ liệu khác khi chỉ sửa tên.
- `ExpirePendingPayments` và lệnh `payments:expire-pending`: lịch mỗi phút, có điểm gọi khi tải trang để hỗ trợ môi trường chưa chạy scheduler. PaymentService chặn tạo nhiều phiên và xử lý thanh toán đến muộn.
- M14 dùng `RefreshDatabase` và seed tự động để có thể chạy cùng một lượt toàn bộ test.

## Bằng chứng giao diện

- [Chi tiết duyệt và lịch sử](approval-detail-desktop.png)
- [Danh sách sau duyệt](approvals-desktop.png)
- [Sửa sản phẩm nhiều phiên bản](catalog-edit-desktop.png)
- [Đăng ký mobile](register-mobile.png)
- [Sản phẩm và cước mobile](product-stringing-mobile.png)

## Chạy lại

Trong backend đã cài dependencies, cấu hình `.env.testing` trỏ tới **database PostgreSQL kiểm thử riêng** trước khi chạy (RefreshDatabase sẽ reset database đó):

```sh
php vendor/bin/phpunit tests app/Modules
```

Từ thư mục gốc:

```sh
node --test frontend/src/modules/*/tests/*.test.mjs
npm --prefix frontend run build
```

Các ca xuyên module nằm ở `backend/tests/Feature/CommerceFlowTest.php`; các ca M03 ở `backend/app/Modules/ProductApprovals/Tests/Feature/ProductApprovalFlowTest.php`.

## Phần chưa nghiệm thu dịch vụ thật

Facebook vẫn chờ tài khoản Meta được xác minh và ứng dụng được cấu hình. Lượt này không nghiệm thu Google, SMTP, Stripe hay AI trên Render, không thực hiện thu/hoàn tiền thật, chưa kiểm tra bản triển khai mới và chưa xuất báo cáo PDF. Kết quả fake chỉ xác nhận nghiệp vụ và hợp đồng tích hợp.
