# Bản tích hợp nhóm ngày 29/12/2026

Nhánh kết quả: `integration/team-2026-12-29`.

## Nguồn code và nguyên tắc

Dùng `config/module-ownership.json` để xác định người phụ trách. Các commit nguồn được chốt trong `config/team-integration-2026-12-29.json`.

| Thành viên | Nhánh nguồn | Module giữ làm bản gốc |
| --- | --- | --- |
| Mỹ | `my` · `2d73978` | M01 Authentication, M10 UserManagement, M11 Email |
| Vũ | `AnhVu_M03-M14` · `342d2a0` | M03 ProductApprovals, M14 BadmintonUtilities |
| Huyền | `feature/tv3-modules` · `c1757bd` | M04 CartCheckout, M06 Orders, M13 Reports |
| Thu | `feature/tv4-modules` · `f9f181a` | M05 Payments, M07 Inventory, M08 Promotions |
| Quốc | `feature/tv5-modules` · `cdfe309` | M02 Catalog, M09 Reviews, M12 Chatbot |

Lịch sử của cả năm nhánh đã được ghép bằng merge commit. Sau đó, commit `cb4f47e` khôi phục toàn bộ cây backend/frontend/tài liệu của mỗi module từ đúng nhánh người phụ trách, kể cả những file không phát sinh xung đột văn bản. Vì thế, các phần một người viết thêm vào module của người khác không tự động ghi đè bản của chủ module. Các nhánh nguồn không bị sửa.

**M01/M10/M11 của Mỹ giữ nguyên toàn bộ source, kiểm thử và tài liệu so với commit nguồn.** Những phần cần gọi vào ba module này được nối từ phía module khác hoặc provider dùng chung.

Các phần giao diện dùng chung lấy nền từ nhánh Huyền và bổ sung điều hướng tới các chức năng còn lại. Các bản mở rộng Catalog/Inventory/ProductApprovals do người khác viết ngoài phân công không được ưu tiên thay cho bản của chủ module; điều này không có nghĩa là các chức năng của mọi người đã hoàn thiện 100%.

## Những điểm nối có chỉnh sửa rõ ràng

- M04/M14: giỏ hàng lưu lựa chọn cước và số kg; mỗi cấu hình là một dòng riêng. Phí và giá cước luôn được tính lại từ dữ liệu server. Checkout vẫn yêu cầu đăng nhập và sử dụng giỏ hàng của M04, có khóa giao dịch, kiểm tra tổng tiền và chống tạo đơn trùng.
- M04/M05/M07: COD/chuyển khoản trừ kho; Stripe giữ kho chờ thanh toán. Webhook của M05 tiếp tục dùng dịch vụ kho M07 để chốt hoặc nhả lượng giữ. Kho xử lý gộp cả vợt lẫn cước theo biến thể; hủy đơn không hoàn kho hai lần.
- M04/M08: ghi nhận `coupon_usages` và trả lượt khi hủy; truyền người dùng/dòng hàng vào bộ tính khuyến mãi. Điều kiện đơn đầu tiên loại trừ chính đơn vừa tạo khi ghi nhận lượt dùng.
- M06/M14: lưu snapshot cước trên dòng đơn, chặn hủy sau xác nhận đối với đơn có căng cước, lên lịch nhắc khi hoàn tất và tắt nhắc khi hủy/trả hàng.
- Provider `TeamIntegrationServiceProvider` gọi API email M11 khi đặt hàng, đổi trạng thái và thu tiền. Đơn tại quầy không có email sẽ bỏ qua thông báo email. Hoàn tất COD tạo chứng từ thu tiền một lần.
- M05/M06/M07 dùng quyền hiệu lực của M10, bao gồm quyền riêng từng nhân viên. Fixtures kiểm thử đã chuyển sang cấp quyền qua M10 thay vì chỉ gắn thêm vai trò tùy ý.
- M02: thứ tự gallery ổn định theo `sort_order,id`; tìm kiếm quản trị không phân biệt hoa thường trên PostgreSQL.
- M12 giữ các chốt bảo vệ dữ liệu đơn/giá/tồn; khi chưa cấu hình AI, tư vấn vợt theo trình độ/lối chơi gọi bộ tư vấn của M14; khi có cấu hình, giữ ưu tiên xử lý AI và các chốt kiểm chứng của M12. Cấu hình AI được nối qua `services.chatbot`.
- Giao diện: bổ sung liên kết tới module thiếu trong menu; lựa chọn và hiển thị căng cước; giữ lựa chọn khi hoàn tác/mua lại; nối trang tiếp tục thanh toán Stripe và nhắc thay cước.

Các kiểm thử M14 giao tiếp checkout được cập nhật theo hợp đồng của chủ M04/M05/M06: khách phải đăng nhập, đặt hàng từ giỏ, Stripe giữ kho và quy trình `pending → confirmed → shipping → completed`. Không thay bộ xử lý của Huyền bằng bản checkout cũ của nhánh khác.

## Kiểm chứng

Chỉ dùng database PostgreSQL mới có tiền tố `m14_check_integration_` và bản code Linux riêng trong Docker. Không reset database local đang sử dụng hoặc database server. Mail dùng transport thử nghiệm; Stripe/AI không gọi dịch vụ thật trong lượt kiểm thử.

- Frontend production build: đạt (`npm --prefix frontend run build`); còn cảnh báo bundle chính lớn hơn 500 kB.
- Frontend unit tests: 63/63 đạt.
- M14 trên database PostgreSQL có seed: 8/8 đạt, 128 assertions.
- Đã chạy đủ 256 ca backend (các module còn lại và kiểm thử chung). Lượt này có 255 ca đạt, phát hiện một lỗi ưu tiên AI ở điểm nối M12/M14.
- Sau khi sửa lỗi đó, chạy lại **toàn bộ M12: 11/11 đạt, 169 assertions**. Các phần backend khác không thay đổi sau lượt đầy đủ.
- Đã chạy lại M14 sau sửa điểm nối chatbot: kết quả ghi ở dòng M14 phía trên. Như vậy 264 ca backend khác nhau đã được kiểm chứng; không còn lỗi kiểm thử được phát hiện chưa xử lý.

Để đối chiếu phần Mỹ:

```powershell
git diff 2d73978 -- backend/app/Modules/Authentication backend/app/Modules/UserManagement backend/app/Modules/Email frontend/src/modules/authentication frontend/src/modules/user-management frontend/src/modules/email docs/features/01-authentication docs/features/10-user-management docs/features/11-email
```

Kết quả phải rỗng. Để xem riêng phần tích hợp so với bản gốc theo chủ module: `git diff cb4f47e`.

## Giới hạn và cấu hình bên ngoài

- Facebook còn phụ thuộc việc xác minh tài khoản Meta và cấu hình ứng dụng hợp lệ.
- Gửi email thật/Google/Stripe/AI trên môi trường triển khai cần cấu hình của môi trường đó; kết quả kiểm thử nội bộ không chứng minh dịch vụ thật đã được cấu hình trên Render.
- M03 đang giữ đúng bản của Vũ; việc merge không thay thế phần phát triển và kiểm thử riêng còn thiếu của module này.
- Bản merge được push lên nhánh tích hợp riêng, chưa cập nhật `main` hoặc triển khai Render.
