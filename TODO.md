# TODO — Phân việc chi tiết cho 5 thành viên

[README và bảng phân công](README.md) · [Quy trình phối hợp](docs/TEAM-WORKFLOW.md)

Đây là checklist triển khai/nghiệm thu, không phải xác nhận chức năng chưa có code. Các ô nghiệp vụ để trống cho đến khi chủ sở hữu rà soát, chạy API thật với PostgreSQL và cung cấp bằng chứng. Code demo/khung hiện có phải được kế thừa. Chỉ tick khi đã đạt tiêu chí, ghi PR và kết quả kiểm thử ngay dưới mục tương ứng.

README giữ phạm vi và phân công ổn định; **chỉ cập nhật tiến độ chi tiết ở TODO.md** để tránh hai bản trạng thái khác nhau. Mã thành viên dùng trong script: `TV1` = Mỹ, `TV2` = Vũ, `TV3` = Huyền, `TV4` = Thu, `TV5` = Quốc.

Phạm vi và tải ước lượng chính thức xem [bảng phân công README](README.md#phân-công-cho-5-thành-viên). Rà lại tải hằng tuần theo [quy trình nhóm](docs/TEAM-WORKFLOW.md#cân-tải-và-trách-nhiệm-bàn-giao).

## Rà soát tích hợp 29/12/2026

Bản ghép năm thành viên đã có trên `main` tại `aa6e26b`. Rà soát sau merge: **280/280 test backend, 3.969 assertions; 63/63 test frontend; build đạt; 11/11 bước trình duyệt đạt**. Đã bổ sung luồng M03, giữ dữ liệu khi sửa sản phẩm và xử lý đơn Stripe bỏ dở. [Kết quả, phạm vi và ảnh](docs/verification/flow-review-2026-12-29/README.md). M01/M10/M11 giữ nguyên so với `my` tại `2d73978`. Các ô nghiệm thu dịch vụ thật/PDF chưa được xác nhận vẫn để trống.

## Viết ở đâu?

| Loại việc | Vị trí trong module được giao |
|---|---|
| Backend endpoint/validation/nghiệp vụ | `Http/Controllers/`, `Http/Requests/`, `Services/` |
| Model/schema/dữ liệu | `Models/`, migration **mới** trong `Database/Migrations/`, `Database/Seeders/ModuleSeeder.php` |
| Route Backend | `Routes/api.php` (tự nạp dưới `/api/v1`) |
| Trang, UI, API Frontend | `pages/`, `components/`, `services/`, CSS trong module |
| Route/menu Frontend | `routes.tsx`, `management.tsx` nếu có quản trị |
| Dữ liệu demo | `demo/`; không dùng kết quả demo làm bằng chứng hoàn thành API thật |
| Kiểm thử | BE `Tests/Feature/`, `Tests/Unit/`; FE `tests/` |
| Báo cáo | `docs/features/<số-module>/docs/`: hợp đồng API, ảnh, hướng dẫn cấu hình, kết quả test và nội dung PDF |

File có tên trong mục “Điểm bắt đầu” là file hiện có; các chức năng còn thiếu tạo file mới trong module. Không có nghĩa tất cả file hiện có đã hoàn thiện.

## TV1 — M01, M10, M11

**Người phụ trách: Mỹ. Mức tải ước lượng: 20 điểm (18 điểm module + 2 điểm điều phối).**

Nhánh gợi ý: `feature/tv1-modules`. Chủ sở hữu bàn giao Backend, Frontend, dữ liệu, test và phần báo cáo.

### M01 — Xác thực và tài khoản

**Ước lượng toàn phạm vi: 9 điểm.**

- **Backend:** [backend/app/Modules/Authentication/](backend/app/Modules/Authentication/)
- **Frontend:** [frontend/src/modules/authentication/](frontend/src/modules/authentication/)
- **Đặc tả/báo cáo:** [docs/features/01-authentication/](docs/features/01-authentication/)
- **Điểm bắt đầu:** AuthController.php; Models/User.php, SocialAccount.php; các trang Login.tsx, Register.tsx, ForgotPassword.tsx, AuthCallback.tsx.
- **Phối hợp:** Mỹ (TV1)/M10: trạng thái khóa và quyền; Mỹ (TV1)/M11: OTP/email; cả nhóm: payload user/token và lỗi 401/403.

- [x] BE: đăng ký bắt buộc OTP email (chưa tạo user/token trước mã đúng); đăng nhập username/password, đăng xuất và thu hồi token; validation, băm mật khẩu, giới hạn thử sai.
- [x] BE: code Google/Facebook OAuth, callback/liên kết tài khoản; OTP/quên mật khẩu qua M11; hồ sơ và địa chỉ riêng. OAuth đã test giả lập.
- [ ] Dịch vụ ngoài: tạo Google/Meta app và cấu hình, nghiệm thu đăng nhập OAuth thật. Người dùng đã xác nhận Google đăng nhập thật thành công; Facebook vẫn chờ Meta xác minh.
- [x] FE: nối API thật cho các trang xác thực; thêm màn hồ sơ/địa chỉ trong pages/; hiển thị lỗi và trạng thái chờ.
- [x] Kiểm thử: sai mật khẩu, tài khoản khóa, OTP sai/hết hạn/dùng lại, callback thất bại, sửa địa chỉ người khác bị từ chối.
- [x] Bàn giao code: hợp đồng API/schema, ảnh UI và hướng dẫn cấu hình trong docs của module. Nghiệm thu dịch vụ ngoài còn chờ như ghi trên.

**Bằng chứng:** nhánh bàn giao `my` (đã tích hợp vào `main`, giữ nguyên cây module); bộ TV1 **50 tests, 461 assertions** trên PostgreSQL 17; FE **14 tests** và production build đạt. [API/hướng dẫn](docs/features/01-authentication/docs/IMPLEMENTATION.md) · [Kết quả và ảnh](docs/features/01-authentication/docs/VERIFICATION.md).

### M10 — Quản lý người dùng

**Ước lượng toàn phạm vi: 5 điểm.**

- **Backend:** [backend/app/Modules/UserManagement/](backend/app/Modules/UserManagement/)
- **Frontend:** [frontend/src/modules/user-management/](frontend/src/modules/user-management/)
- **Đặc tả/báo cáo:** [docs/features/10-user-management/](docs/features/10-user-management/)
- **Điểm bắt đầu:** CustomerController.php; Models/Role.php, Permission.php; pages/PeoplePanel.tsx.
- **Phối hợp:** Mỹ (TV1)/M01: User thuộc Authentication, thay đổi model này phải được phối hợp; cả nhóm: middleware quyền.

- [x] BE: CRUD tài khoản theo quyền, tìm kiếm/phân trang, phân vai trò, khóa/mở và kiểm tra quyền server.
- [x] BE: khóa hoặc thay quyền phải tác động đến phiên/API; bảo vệ quy tắc tài khoản Admin cuối cùng.
- [x] FE: nối API quản lý tài khoản và dialog; phân biệt khách hàng/nhân viên/Admin.
- [x] M10 bổ sung: lịch sử mua theo user_id (Admin, chỉ đọc, phân trang, giữ lịch sử xóa mềm); API/UI gán quyền nghiệp vụ nhân viên, migration riêng, thu hồi token và middleware kiểm quyền.
- [x] Tích hợp nhóm: M06/M07 sử dụng quyền hiệu lực M10 tại lớp xử lý API; đã kiểm thử phân quyền trong bộ tích hợp, không sửa cây module Mỹ.
- [x] Kiểm thử: tự nâng quyền, truy cập sai vai trò, token tài khoản bị khóa, xóa/khóa Admin cuối cùng.
- [x] Bàn giao code: hợp đồng API/schema, ảnh UI và hướng dẫn cấu hình trong docs của module. Nghiệm thu dịch vụ ngoài còn chờ như ghi trên.

**Bằng chứng:** [API/quy tắc/file](docs/features/10-user-management/docs/IMPLEMENTATION.md); kiểm thử trình duyệt với API thật: tạo/tìm/khóa user; desktop/mobile. [Ảnh và lệnh test TV1](docs/features/01-authentication/docs/VERIFICATION.md).

### M11 — Gửi email — Mailtrap

**Ước lượng toàn phạm vi: 4 điểm.**

- **Backend:** [backend/app/Modules/Email/](backend/app/Modules/Email/)
- **Frontend:** [frontend/src/modules/email/](frontend/src/modules/email/)
- **Đặc tả/báo cáo:** [docs/features/11-email/](docs/features/11-email/)
- **Điểm bắt đầu:** Mail/OtpMail.php; Resources/views/; FE hiện có khung module, chỉ tạo UI nếu có nghiệp vụ cần thiết.
- **Phối hợp:** Mỹ (TV1)/M01: OTP; Huyền (TV3)/M06 và Thu (TV4)/M05: sự kiện đơn/thanh toán; Vũ (TV2)/M14: nhắc cước.

- [x] BE: template/service OTP, đơn, thanh toán, nhắc cước; M01 đã gọi OTP, hợp đồng bàn giao M05/M06/M14 có trong tài liệu.
- [x] M11 bổ sung: welcome sau xác minh OTP (đã nối M01); email thay đổi trạng thái đơn có khóa sự kiện chống trùng, template và test riêng; provider tích hợp đã nối sự kiện M06.
- [ ] Dịch vụ ngoài: preview local đã dùng Gmail SMTP, gửi OTP đăng ký thật thành công và người dùng xác nhận nhận thư (28/12); còn cấu hình/nghiệm thu gửi email trên server.
- [x] Tích hợp nhóm: đã nối thông báo M06/M05 qua provider chung và M14 qua dịch vụ nhắc cước; luồng liên module đã đạt kiểm thử với Mail fake.
- [x] BE: gửi sau commit, retry và chống gửi trùng; không ghi OTP/khóa bí mật vào log.
- [x] FE: component gửi lại email/trạng thái nếu cần; màn OTP/quên mật khẩu vẫn thuộc M01.
- [x] Kiểm thử: Mail/Queue fake, commit/rollback, retry/dedupe, lỗi SMTP an toàn, OTP hết hạn bị hủy.
- [ ] Nghiệm thu sau cấu hình: lưu bằng chứng Mailtrap thật và test tích hợp email với đơn/thanh toán của nhóm.
- [x] Bàn giao code: hợp đồng API/schema, ảnh UI và hướng dẫn cấu hình trong docs của module. Nghiệm thu dịch vụ ngoài còn chờ như ghi trên.

**Bằng chứng:** [service/API/bàn giao](docs/features/11-email/docs/IMPLEMENTATION.md) · [tạo Mailtrap sau](docs/features/11-email/docs/SETUP.md) · [kết quả test và ảnh nhật ký](docs/features/01-authentication/docs/VERIFICATION.md). Gmail local đã có OTP đăng ký sent và người nhận xác nhận; email trên Render chưa nghiệm thu.

## TV2 — M03, M14

**Người phụ trách: Vũ. Mức tải ước lượng: 20 điểm.**

Nhánh gợi ý: `feature/tv2-modules`. Chủ sở hữu bàn giao Backend, Frontend, dữ liệu, test và phần báo cáo.

### M03 — Duyệt yêu cầu sản phẩm

**Ước lượng toàn phạm vi: 5 điểm.**

- **Backend:** [backend/app/Modules/ProductApprovals/](backend/app/Modules/ProductApprovals/)
- **Frontend:** [frontend/src/modules/product-approvals/](frontend/src/modules/product-approvals/)
- **Đặc tả/báo cáo:** [docs/features/03-product-approvals/](docs/features/03-product-approvals/)
- **Điểm bắt đầu:** ProductApprovalController.php; pages/ApprovalsPanel.tsx; services/ và components/ của module.
- **Phối hợp:** Quốc (TV5)/M02: hợp đồng cập nhật sản phẩm; Thu (TV4)/M07: duyệt sản phẩm không tự sinh tồn.

- [x] BE: nhân viên tạo yêu cầu thêm/sửa/ẩn sản phẩm; lưu nội dung trước/sau, lý do và lịch sử.
- [x] BE: Admin duyệt/từ chối trong transaction; chỉ áp dụng yêu cầu đang chờ và áp dụng đúng một lần.
- [x] FE: nối API danh sách, gửi yêu cầu, xem khác biệt và dialog duyệt; nhân viên chỉ xem phạm vi được phép.
- [x] Kiểm thử: nhân viên tự duyệt bị chặn, duyệt lặp không cập nhật lần nữa, từ chối không đổi catalog và không tăng tồn.
- [x] Bàn giao: cập nhật hợp đồng API/schema, ảnh UI, hướng dẫn cấu hình và phần báo cáo tại thư mục docs của module.

**Bằng chứng hoàn thành code:** 12 ca M03 trong bộ 280 ca PostgreSQL; trình duyệt tạo/duyệt và chặn từ chối thiếu lý do. [Hợp đồng và quy tắc](docs/features/03-product-approvals/docs/IMPLEMENTATION.md) · [Kết quả và ảnh](docs/verification/flow-review-2026-12-29/README.md). Chưa xuất báo cáo PDF.

### M14 — Tư vấn và tiện ích cầu lông

**Ước lượng toàn phạm vi: 15 điểm.**

- **Backend:** [backend/app/Modules/BadmintonUtilities/](backend/app/Modules/BadmintonUtilities/)
- **Frontend:** [frontend/src/modules/badminton-utilities/](frontend/src/modules/badminton-utilities/)
- **Đặc tả/báo cáo:** [docs/features/14-badminton-utilities/](docs/features/14-badminton-utilities/)
- **Điểm bắt đầu:** BE/FE hiện có khung routes và seed; tạo controller/service/model/trang trong BadmintonUtilities và badminton-utilities.
- **Phối hợp:** Quốc (TV5)/M02: thông số; Huyền (TV3)/M04/M06: dòng đơn; Thu (TV4)/M07: cước; Mỹ (TV1)/M11: lịch gửi; Quốc (TV5)/M12: tư vấn.

- [ ] BE + FE: trắc nghiệm chọn vợt theo trình độ/lối chơi/lực tay/ngân sách; gợi ý 3 mẫu còn hàng với lý do.
- [ ] BE + FE: so sánh 2–3 vợt bằng bảng/radar chuẩn hóa; tư vấn size theo hãng.
- [ ] BE + FE: chọn cước/mức căng/phí theo dòng đơn; kiểm tra mức căng tối đa và tính phí tại server.
- [ ] BE + FE: gợi ý mua kèm; bật/tắt nhắc thay cước và tính lịch theo tần suất từ ngày hoàn thành đơn.
- [ ] Admin: cấu hình thông số, bảng size, cước/phí và sản phẩm liên quan trong trang của module.
- [ ] Kiểm thử: không gợi ý hàng hết, không vượt mức căng, tồn/phí khớp đơn, hủy đúng giới hạn và tắt nhắc thì ngừng gửi.
- [ ] Bàn giao: cập nhật hợp đồng API/schema, ảnh UI, hướng dẫn cấu hình và phần báo cáo tại thư mục docs của module.

**Bằng chứng hoàn thành:** PR: … · Lệnh/kết quả test: … · Ảnh/tài liệu: …

## TV3 — M04, M06, M13

**Người phụ trách: Huyền. Mức tải ước lượng: 21 điểm.**

Nhánh gợi ý: `feature/tv3-modules`. Chủ sở hữu bàn giao Backend, Frontend, dữ liệu, test và phần báo cáo.

### M04 — Giỏ hàng và đặt hàng

**Ước lượng toàn phạm vi: 8 điểm.**

- **Backend:** [backend/app/Modules/CartCheckout/](backend/app/Modules/CartCheckout/)
- **Frontend:** [frontend/src/modules/cart-checkout/](frontend/src/modules/cart-checkout/)
- **Đặc tả/báo cáo:** [docs/features/04-cart-checkout/](docs/features/04-cart-checkout/)
- **Điểm bắt đầu:** CartController.php, CheckoutController.php; pages/ và demo/ của cart-checkout.
- **Phối hợp:** Mỹ (TV1)/M01: gộp giỏ/địa chỉ; Huyền (TV3)/M06 và Thu (TV4)/M08: đơn/mã; Thu (TV4)/M05/M07: thanh toán/tồn.

- [x] BE: giỏ khách/giỏ tài khoản và gộp khi đăng nhập; cập nhật số lượng, xóa dòng, kiểm tra biến thể.
- [x] BE: checkout lấy giá/tổng tiền từ server; snapshot địa chỉ/giá, áp mã M08, tạo đơn M06 trong transaction và phối hợp giữ/trừ tồn.
- [x] FE: nối API giỏ và checkout, địa chỉ, lựa chọn phương thức thanh toán; chặn gửi lặp và hiển thị lỗi tồn/giá thay đổi.
- [x] Kiểm thử: sửa giá trong request không được áp dụng, giỏ trống, hết hàng, mã hết hạn, gửi checkout lặp và gộp giỏ.
- [x] Bàn giao: cập nhật hợp đồng API/schema, ảnh UI, hướng dẫn cấu hình và phần báo cáo tại thư mục docs của module.

**Bằng chứng hoàn thành:** Nhánh `feature/tv3-modules` · 33 test BE, 8 test FE, 27 bước trình duyệt đạt · [Kết quả test và ảnh](docs/features/04-cart-checkout/docs/TEST-EVIDENCE.md) · [Hợp đồng API](docs/features/04-cart-checkout/docs/API.md). Stripe chờ M05, email chờ M11.

### M06 — Đơn hàng

**Ước lượng toàn phạm vi: 8 điểm.**

- **Backend:** [backend/app/Modules/Orders/](backend/app/Modules/Orders/)
- **Frontend:** [frontend/src/modules/orders/](frontend/src/modules/orders/)
- **Đặc tả/báo cáo:** [docs/features/06-orders/](docs/features/06-orders/)
- **Điểm bắt đầu:** OrderController.php; Models/Order.php, OrderItem.php, Shipment.php; pages/MyOrders.tsx, OrdersPanel.tsx.
- **Phối hợp:** Thu (TV4)/M05/M07 và Huyền (TV3)/M13: tiền/tồn/báo cáo; Mỹ (TV1)/M11: thông báo; Vũ (TV2)/M14: dòng đơn căng cước.

- [x] BE: danh sách/chi tiết đơn khách hàng, đơn phân công cho nhân viên và quản lý đơn Admin; lọc/phân trang.
- [x] BE: quy tắc chuyển trạng thái, phân công, hủy, giao hàng; ghi lịch sử và phối hợp hoàn tồn đúng một lần.
- [x] FE: nối API theo dõi đơn và quản trị đơn; chỉ hiện thao tác hợp lệ nhưng vẫn kiểm tra quyền ở Backend.
- [x] Kiểm thử: xem đơn người khác, nhân viên sửa đơn ngoài phân công, chuyển trạng thái ngược, hủy sau giới hạn, hủy lặp.
- [x] Bàn giao: cập nhật hợp đồng API/schema, ảnh UI, hướng dẫn cấu hình và phần báo cáo tại thư mục docs của module.

**Bằng chứng hoàn thành:** Nhánh `feature/tv3-modules` · 25 test BE, 6 test FE, 21 bước trình duyệt đạt với PostgreSQL · [Kết quả test và ảnh](docs/features/06-orders/docs/TEST-EVIDENCE.md) · [Hợp đồng API](docs/features/06-orders/docs/API.md). Hoàn tiền chờ M05, email chờ M11, căng cước chờ M14.

### M13 — Thống kê và báo cáo

**Ước lượng toàn phạm vi: 5 điểm.**

- **Backend:** [backend/app/Modules/Reports/](backend/app/Modules/Reports/)
- **Frontend:** [frontend/src/modules/reports/](frontend/src/modules/reports/)
- **Đặc tả/báo cáo:** [docs/features/13-reports/](docs/features/13-reports/)
- **Điểm bắt đầu:** DashboardController.php; pages/DashboardPanel.tsx, ReportsPanel.tsx; components/ của reports.
- **Phối hợp:** Huyền (TV3)/M06 và Thu (TV4)/M05/M07: nguồn dữ liệu và cách tính; Mỹ (TV1)/M10: quyền báo cáo.

- [x] BE: thống kê doanh thu/đơn/sản phẩm/tồn theo thời gian; quy định rõ đơn hợp lệ, hoàn tiền và múi giờ.
- [x] BE: xuất báo cáo CSV có phân quyền; lọc ngày và dữ liệu đủ lớn không làm treo request.
- [x] FE: nối API dashboard/biểu đồ/bộ lọc/xuất báo cáo; nhân viên chỉ thấy chỉ số trong phạm vi được phép.
- [x] Kiểm thử: đối soát tổng với đơn/thanh toán/hoàn tiền, khoảng ngày rỗng, biên ngày và sai quyền.
- [x] Bàn giao: cập nhật hợp đồng API/schema, ảnh UI, hướng dẫn cấu hình và phần báo cáo tại thư mục docs của module.

**Bằng chứng hoàn thành:** Nhánh `feature/tv3-modules` · 19 test BE, 8 test FE, trình duyệt đủ 4 actor đạt với PostgreSQL · [Kết quả test và ảnh](docs/features/13-reports/docs/TEST-EVIDENCE.md) · [Hợp đồng API](docs/features/13-reports/docs/API.md). Hoàn tiền một phần chờ M05, mục menu "Báo cáo" chờ PR tích hợp layout.

## TV4 — M05, M07, M08

**Người phụ trách: Thu. Mức tải ước lượng: 21 điểm.**

Nhánh gợi ý: `feature/tv4-modules`. Chủ sở hữu bàn giao Backend, Frontend, dữ liệu, test và phần báo cáo.

### M05 — Thanh toán

**Ước lượng toàn phạm vi: 9 điểm.**

- **Backend:** [backend/app/Modules/Payments/](backend/app/Modules/Payments/)
- **Frontend:** [frontend/src/modules/payments/](frontend/src/modules/payments/)
- **Đặc tả/báo cáo:** [docs/features/05-payments/](docs/features/05-payments/)
- **Điểm bắt đầu:** StripeController.php; Models/Payment.php; FE hiện có khung routes.tsx, tạo trang/component trong module này.
- **Phối hợp:** Huyền (TV3)/M04/M06: hợp đồng thanh toán và trạng thái đơn; Thu (TV4)/M07: giải phóng/hoàn tồn; Mỹ (TV1)/M11: email.

- [ ] BE: tạo phiên Stripe test từ tổng tiền đơn trên server; xác minh chữ ký webhook và xử lý sự kiện trùng.
- [ ] BE: cập nhật kết quả thanh toán/hoàn tiền có lưu lịch sử; kiểm tra quyền trên đơn và số tiền/đơn vị tiền.
- [ ] FE: tạo giao diện kết quả thành công/hủy/thất bại, trạng thái chờ webhook; nối bước thanh toán qua hợp đồng M04.
- [ ] Kiểm thử: webhook giả, webhook lặp/đến sai thứ tự, thanh toán lỗi/hủy và hoàn tiền; không tin URL redirect để đánh dấu đã trả tiền.
- [ ] Bàn giao: cập nhật hợp đồng API/schema, ảnh UI, hướng dẫn cấu hình và phần báo cáo tại thư mục docs của module.

**Bằng chứng hoàn thành:** PR: … · Lệnh/kết quả test: … · Ảnh/tài liệu: …

### M07 — Kho

**Ước lượng toàn phạm vi: 7 điểm.**

- **Backend:** [backend/app/Modules/Inventory/](backend/app/Modules/Inventory/)
- **Frontend:** [frontend/src/modules/inventory/](frontend/src/modules/inventory/)
- **Đặc tả/báo cáo:** [docs/features/07-inventory/](docs/features/07-inventory/)
- **Điểm bắt đầu:** InventoryController.php; Models/Inventory.php, StockTransaction.php; pages/InventoryPanel.tsx.
- **Phối hợp:** Quốc (TV5)/M02: biến thể; Huyền (TV3)/M04/M06 và Thu (TV4)/M05: quy tắc tồn; Vũ (TV2)/M14: tồn cước.

- [ ] Chuẩn hóa cấu trúc: chuyển Stocktaking.php, StocktakingItem.php từ backend/app/Models/ vào Inventory/Models/ trong PR tích hợp; cập nhật namespace/import và kiểm thử liên quan.
- [ ] BE: nhập/xuất/điều chỉnh/kiểm kê theo biến thể; lịch sử người làm/lý do; transaction và khóa dữ liệu khi cần.
- [ ] BE: cung cấp thao tác giữ/trừ/hoàn tồn cho checkout/đơn/thanh toán, chống âm kho và hoàn tồn hai lần.
- [ ] FE: nối API bảng kho, nhập hàng, kiểm kê và lịch sử; thông báo thiếu tồn.
- [ ] Kiểm thử: hai checkout đồng thời, số lượng âm, điều chỉnh sai quyền, hủy lặp và đối soát kiểm kê.
- [ ] Bàn giao: cập nhật hợp đồng API/schema, ảnh UI, hướng dẫn cấu hình và phần báo cáo tại thư mục docs của module.

**Bằng chứng hoàn thành:** PR: … · Lệnh/kết quả test: … · Ảnh/tài liệu: …

### M08 — Khuyến mãi

**Ước lượng toàn phạm vi: 5 điểm.**

- **Backend:** [backend/app/Modules/Promotions/](backend/app/Modules/Promotions/)
- **Frontend:** [frontend/src/modules/promotions/](frontend/src/modules/promotions/)
- **Đặc tả/báo cáo:** [docs/features/08-promotions/](docs/features/08-promotions/)
- **Điểm bắt đầu:** Services/CouponCalculator.php; Models/Coupon.php, Promotion.php, PromotionCondition.php; pages/PromotionsPanel.tsx.
- **Phối hợp:** Huyền (TV3)/M04/M06: áp mã và lượt dùng; Thu (TV4)/M05: tổng tiền cuối cùng.

- [ ] BE: CRUD mã/chương trình/điều kiện; ngày hiệu lực, đơn tối thiểu, hạn mức và số lượt sử dụng.
- [ ] BE: tính giảm giá trên server qua service module; quy tắc làm tròn, cộng dồn, đặt/hoàn lượt dùng khi đơn thay đổi.
- [ ] FE: nối API quản trị mã và component áp mã; hiển thị lý do mã không dùng được.
- [ ] Kiểm thử: mã hết hạn, chưa đến ngày, vượt hạn mức, dùng đồng thời và đơn hủy.
- [ ] Bàn giao: cập nhật hợp đồng API/schema, ảnh UI, hướng dẫn cấu hình và phần báo cáo tại thư mục docs của module.

**Bằng chứng hoàn thành:** PR: … · Lệnh/kết quả test: … · Ảnh/tài liệu: …

## TV5 — M02, M09, M12

**Người phụ trách: Quốc. Mức tải ước lượng: 20 điểm.**

Nhánh gợi ý: `feature/tv5-modules`. Chủ sở hữu bàn giao Backend, Frontend, dữ liệu, test và phần báo cáo.

### M02 — Sản phẩm, danh mục và thương hiệu

**Ước lượng toàn phạm vi: 8 điểm.**

- **Backend:** [backend/app/Modules/Catalog/](backend/app/Modules/Catalog/)
- **Frontend:** [frontend/src/modules/catalog/](frontend/src/modules/catalog/)
- **Đặc tả/báo cáo:** [docs/features/02-catalog/](docs/features/02-catalog/)
- **Điểm bắt đầu:** CatalogController.php, AdminProductController.php; pages/Home.tsx, Products.tsx, ProductDetail.tsx, ProductsPanel.tsx.
- **Phối hợp:** Thu (TV4)/M07: đọc tồn; Vũ (TV2)/M03: áp dụng dữ liệu được duyệt; Vũ (TV2)/M14: thông số tư vấn.

- [ ] BE: CRUD danh mục, hãng, sản phẩm, biến thể và ảnh; lọc/tìm kiếm/sắp xếp/phân trang; validation và phân quyền.
- [ ] FE: giữ phong cách giao diện hiện tại; nối API trang chủ, danh sách, chi tiết và quản trị; thêm tải/lỗi/rỗng, upload ảnh.
- [ ] Dữ liệu: bổ sung thông số vợt/giày, ảnh và dữ liệu seed; thay đổi schema mới đặt trong Database/Migrations/.
- [ ] Kiểm thử: sản phẩm ẩn không xuất hiện ở cửa hàng, lọc đúng, SKU trùng bị chặn, nhân viên không vượt luồng duyệt.
- [ ] Bàn giao: cập nhật hợp đồng API/schema, ảnh UI, hướng dẫn cấu hình và phần báo cáo tại thư mục docs của module.

**Bằng chứng hoàn thành:** PR: … · Lệnh/kết quả test: … · Ảnh/tài liệu: …

### M09 — Đánh giá sản phẩm

**Ước lượng toàn phạm vi: 4 điểm.**

- **Backend:** [backend/app/Modules/Reviews/](backend/app/Modules/Reviews/)
- **Frontend:** [frontend/src/modules/reviews/](frontend/src/modules/reviews/)
- **Đặc tả/báo cáo:** [docs/features/09-reviews/](docs/features/09-reviews/)
- **Điểm bắt đầu:** Models/Review.php; BE/FE có khung module, tạo controller/service và trang/component còn thiếu.
- **Phối hợp:** Huyền (TV3)/M06: xác nhận đã mua; Quốc (TV5)/M02: component hiển thị qua hợp đồng tích hợp.

- [ ] BE: tạo/sửa/xóa đánh giá theo chính sách; chỉ đánh giá sản phẩm thuộc đơn đã hoàn thành của mình.
- [ ] BE: kiểm duyệt, nội dung/ảnh, tổng điểm và phân trang; ngăn đánh giá trùng vượt quy định.
- [ ] FE: tạo component đánh giá trên chi tiết sản phẩm, form sau mua và trang kiểm duyệt trong module này.
- [ ] Kiểm thử: chưa mua, chưa hoàn thành, đánh giá đơn người khác, đánh giá bị ẩn không tính sai điểm.
- [ ] Bàn giao: cập nhật hợp đồng API/schema, ảnh UI, hướng dẫn cấu hình và phần báo cáo tại thư mục docs của module.

**Bằng chứng hoàn thành:** PR: … · Lệnh/kết quả test: … · Ảnh/tài liệu: …

### M12 — Chatbot trợ lý

**Ước lượng toàn phạm vi: 8 điểm.**

- **Backend:** [backend/app/Modules/Chatbot/](backend/app/Modules/Chatbot/)
- **Frontend:** [frontend/src/modules/chatbot/](frontend/src/modules/chatbot/)
- **Đặc tả/báo cáo:** [docs/features/12-chatbot/](docs/features/12-chatbot/)
- **Điểm bắt đầu:** ChatbotController.php; components/ và demo/ của chatbot.
- **Phối hợp:** Quốc (TV5)/M02: catalog; Huyền (TV3)/M06: đơn theo quyền; Vũ (TV2)/M14: cùng bộ quy tắc gợi ý.

- [ ] BE: tích hợp nhà cung cấp AI qua service; lấy dữ liệu sản phẩm/chính sách thực tế, giữ khóa ở server.
- [ ] BE: chỉ đọc đơn của user hiện tại; giới hạn request, xử lý timeout và câu hỏi không có dữ liệu.
- [ ] FE: nối API widget chat, trạng thái đang trả lời/lỗi/thử lại và lịch sử theo phạm vi phiên.
- [ ] Kiểm thử: giá/tồn phải có nguồn dữ liệu, khách không xem đơn riêng, không lộ khóa và có thông báo khi AI lỗi.
- [ ] Bàn giao: cập nhật hợp đồng API/schema, ảnh UI, hướng dẫn cấu hình và phần báo cáo tại thư mục docs của module.

**Bằng chứng hoàn thành:** PR: … · Lệnh/kết quả test: … · Ảnh/tài liệu: …

## Việc chung — Mỹ (TV1) điều phối, các bên liên quan cùng review

- [x] Gán tên thật cho Mỹ (TV1)–Quốc (TV5) trong README, TODO và manifest ownership.
- [ ] Điền GitHub username thật trong `.github/CODEOWNERS.example` trước khi dùng CODEOWNERS thật.
- [ ] Chốt hợp đồng API/schema/quyền tại docs từng module trước khi nối các luồng liên quan.
- [ ] Gom thay đổi `frontend/src/shared/`, `frontend/src/app/`, HTTP client, provider/config, dependency và lockfile thành PR tích hợp; không để từng thành viên tự sửa các file này để thêm nghiệp vụ.
- [ ] Rà soát model còn ở `backend/app/Models/`: Stocktaking/StocktakingItem do Thu (TV4) chuẩn hóa vào Inventory; ReturnRequest/WarrantyRequest/SupportRequest/Wishlist/WishlistItem cần chốt phạm vi và chủ sở hữu trước khi chuyển, không tự phát sinh module thứ 15.
- [ ] Chạy tích hợp 4 actor: đăng nhập → mua hàng → Stripe → kho → đơn → email → đánh giá/báo cáo; kiểm tra chatbot và tiện ích.
- [ ] Mỹ (TV1) tổng hợp PDF, từng người viết phần module mình; cả nhóm rà soát source, hướng dẫn chạy và kịch bản thuyết trình trước 08/01/2027.

## Trước mỗi PR

Làm theo [quy trình và kiểm tra phạm vi](docs/TEAM-WORKFLOW.md#quy-trình), đáp ứng [điều kiện hoàn thành](docs/TEAM-WORKFLOW.md#điều-kiện-hoàn-thành-module). Cập nhật bằng chứng ngay dưới module tương ứng ở file này.
