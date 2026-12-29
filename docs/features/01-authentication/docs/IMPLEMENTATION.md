# M01 — Xác thực và tài khoản — Mỹ (TV1)

Ngày cập nhật: 20/12/2026. Nhánh triển khai: `feature/tv1-modules`.

## Phạm vi đã triển khai

Laravel/Sanctum + React + PostgreSQL. Đăng ký chỉ tạo CUSTOMER sau khi xác minh OTP email, đăng nhập email hoặc username, đăng xuất thiết bị hiện tại/tất cả thiết bị, hồ sơ, đổi mật khẩu, CRUD địa chỉ riêng, quên mật khẩu bằng OTP và luồng OAuth Google/Facebook.

Frontend: `/login`, `/register`, `/forgot-password`, `/auth/callback`, `/account`. Sau đăng nhập, khách hàng đến `/account`, nhân viên đến `/employee/customers`, Admin đến `/admin/users`. Điều hướng riêng của TV1 nối Hồ sơ / Người dùng / Email / Tổng quan; menu registry được giữ cho chế độ demo. Không sửa header/layout dùng chung.

Đã tạo Google client và điền cấu hình Google/Mailtrap Sandbox theo hướng dẫn; chưa nghiệm thu đăng nhập/gửi thư thật với code mới. Facebook chờ xác minh tài khoản Meta theo yêu cầu xử lý sau. Nút OAuth tự vô hiệu hóa khi thiếu cấu hình; các nhánh nhà cung cấp được kiểm thử bằng Socialite/Mail/Queue fake. Xem [SETUP.md](SETUP.md).

## Hợp đồng API

Mọi đường dẫn có tiền tố `/api/v1`. Bearer token dùng header `Authorization: Bearer <token>`.

| Method | Đường dẫn | Dữ liệu chính / kết quả |
|---|---|---|
| POST | `/auth/register` | name, email, username?, phone?, password, password_confirmation → `data: {email,challenge,expires_in,resend_after}` (202); chưa tạo user/token |
| POST | `/auth/register/verify-otp` | email, challenge, otp → chỉ khi hợp lệ mới tạo CUSTOMER, đặt email_verified_at, trả `data: {token,user}` (201) |
| POST | `/auth/register/resend-otp` | email, challenge → mã/phiên mới (202); cooldown 60 giây, phiên cũ vô hiệu |
| POST | `/auth/login` | login (email/username), password → `data: {token,user}` |
| GET | `/auth/me` | User hiện tại, cần Bearer token |
| POST | `/auth/logout` | Thu hồi token hiện tại |
| POST | `/auth/logout-all` | Thu hồi tất cả token |
| GET/PUT | `/auth/profile` | GET thêm addresses/social_accounts; PUT chỉ name, username, phone |
| PUT | `/auth/password` | current_password, password, password_confirmation; thu hồi mọi token |
| POST | `/auth/addresses` | receiver_name, phone, line1, city; line2/ward/district/is_default tùy chọn |
| PUT/DELETE | `/auth/addresses/{id}` | Chỉ địa chỉ của chính user; trả 404 nếu không sở hữu |
| POST | `/auth/forgot-password` | email; luôn trả thông báo chung cho email đúng định dạng |
| POST | `/auth/verify-otp` | email, otp (6 số) → `data.reset_token` |
| POST | `/auth/reset-password` | email, reset_token, password, password_confirmation |
| GET | `/auth/providers` | `data: {google: boolean, facebook: boolean}` |
| GET | `/auth/{provider}/redirect` | client_state do FE tạo; redirect sang nhà cung cấp |
| GET | `/auth/{provider}/callback` | Callback có session/state của Socialite |
| POST | `/auth/social/exchange` | code dùng một lần → `data: {token,user}` |
| POST | `/auth/social/{provider}/link` | Cần Bearer token → `data.url` để bắt đầu liên kết |

`user` giữ hợp đồng cũ: id, name, email, username, phone, avatar, status, roles (mảng tên vai trò). Không trả password/OTP hash. Lỗi validation 422 có `message/errors`; chưa đăng nhập 401; tài khoản khóa 403; vượt lượt 429; không có tài nguyên 404.

## Quy tắc nghiệp vụ

- Password 8–128 ký tự, xác nhận trùng; băm bằng Hash/cast của Laravel. Token đăng nhập mới hết hạn sau 7 ngày.
- Sai đăng nhập 5 lần theo login/IP sẽ bị giới hạn 5 phút; route có thêm giới hạn theo IP.
- Đăng ký/hồ sơ không nhận role, status, email_verified_at từ client. Đăng ký gồm hai bước: nhập thông tin → OTP email → tạo user. Chưa đúng OTP thì không có user, hồ sơ khách hàng hoặc token đăng nhập. Chỉ server đặt email_verified_at sau OTP hợp lệ.
- OTP đăng ký gồm 6 số, hạn 60 giây, tối đa 5 lần sai; gửi lại cách ít nhất 60 giây, xoay challenge và hủy mã cũ. Ràng buộc OTP với email và challenge ngẫu nhiên để không xác minh nhầm một bộ thông tin khác. Yêu cầu đăng ký khóa theo email; verify/claim username chạy transaction, không tạo user một phần.
- Yêu cầu đăng ký tạm lưu trong registration_requests: mật khẩu đã băm nằm trong profile mã hóa, OTP/challenge băm; không lưu mật khẩu thô. Sau thành công xóa profile/OTP/challenge, giữ used_at. Yêu cầu bỏ dở hết hạn không thể xác minh; chưa có lịch dọn tự động. UI demo không tạo tài khoản bỏ qua xác minh.
- OTP sống 60 giây, tối đa 5 lần sai; gửi lại cách ít nhất 60 giây và vô hiệu hóa mã cũ. Sau xác minh, reset_token sống 15 phút, dùng một lần. Đặt lại mật khẩu thu hồi token cũ.
- Mỗi user có đúng một địa chỉ mặc định nếu còn địa chỉ. Xóa mặc định chọn địa chỉ còn lại. Khóa user khi thay đổi địa chỉ để tránh hai mặc định đồng thời.
- Socialite kiểm tra OAuth state bằng session. FE lưu nonce theo tab, kiểm tra ở callback rồi xóa. URL chỉ chứa mã chuyển tiếp ngắn hạn, không chứa API bearer token.
- Không tự gộp tài khoản đã có chỉ vì email trùng. Muốn liên kết phải đăng nhập bằng tài khoản đó trước. Tài khoản social mới chỉ có CUSTOMER; không thể tự nhận ADMIN/EMPLOYEE.

## Database và file triển khai

Migration mới `Authentication/Database/Migrations/2026_12_20_000002_harden_authentication_challenges.php` bổ sung reset_token_hash/verified_at và bảng auth_handoffs (mã được băm, hạn dùng, thời điểm đã dùng). Migration mới `2026_12_20_000003_create_registration_requests_table.php` thêm bảng yêu cầu đăng ký tạm, chưa tạo tài khoản. Không sửa migration lịch sử. Cần chạy migration M11 cùng lúc vì OTP sử dụng email_deliveries.

Controller nằm trong `Http/Controllers/{AuthController,RegistrationController,ProfileController,SocialController}.php`; payload dùng `Services/UserPayload.php`. FE và CSS chỉ trong `frontend/src/modules/authentication/`.

## Kiểm thử và bằng chứng

Bộ TV1: 33 tests / 201 assertions trên PostgreSQL 17, gồm đăng ký chống nâng quyền, login giới hạn, user khóa, logout, hồ sơ, quyền địa chỉ, OTP sai/hết hạn/dùng lại/gửi lại; social state, email trùng Admin, cấp CUSTOMER, code hết hạn/dùng lại và liên kết có xác thực.

[Chạy kiểm thử và xem ảnh giao diện](VERIFICATION.md). Các ảnh dùng dữ liệu riêng trên máy, không lấy thông tin bí mật/OTP từ môi trường thật.

Luồng đăng ký được kiểm tra bằng trình duyệt với API/PostgreSQL thật ở bản xem thử: trước OTP không có user/token; mã sai không đăng nhập; mã đúng tạo CUSTOMER và chuyển /account. [Thiết lập gửi thư thật](../../11-email/docs/SETUP.md).

## Validation mật khẩu

StrongPassword trong M01 kiểm tra 8–128 ký tự, chữ thường, chữ hoa, số và ký tự đặc biệt; không tính khoảng trắng là ký tự đặc biệt. M01/M10 dùng chung quy tắc và AccountValidation để trả lỗi tiếng Việt. Xác nhận mật khẩu bắt buộc khi tạo/đổi mật khẩu. Frontend kiểm tra tương ứng và hiển thị thông báo khi trường bắt buộc rỗng hoặc nhập sai.
