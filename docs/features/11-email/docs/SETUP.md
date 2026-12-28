# M11 — Cấu hình gửi thư local và server

## Gmail thật trên bản local

Preview local hiện dùng smtp.gmail.com:587, MAIL_MAILER=smtp, MAIL_SCHEME=smtp; địa chỉ gửi trùng tài khoản SMTP. Giữ nguyên mật khẩu ứng dụng trong môi trường riêng, không dùng mật khẩu đăng nhập Google trong tài liệu/source. Xem [hướng dẫn mật khẩu ứng dụng của Google](https://support.google.com/accounts/answer/185833?hl=vi).

Không đặt MAIL_URL rỗng: xóa biến nếu dùng cấu hình host/port/username/password. EmailService cũng xử lý URL rỗng để tránh Laravel ghi đè transport. Thay đổi env của Docker cần recreate container, config:clear đơn thuần không thay được biến đã inject.

Ngày 28/12/2026 đã gửi email kiểm tra và OTP đăng ký thật qua Gmail trong preview (nhật ký status sent); người nhận đã xác nhận email OTP tới hộp thư. Chưa tạo User/token trước nhập mã đúng; thử tạo tài khoản thủ công bằng form đăng ký và mã mới nhất. Google login và đăng ký email dùng chung bảng users nên không đăng ký trùng email đã dùng Google.

Render Free chặn SMTP 25/465/587: cấu hình Gmail local không đồng nghĩa gửi được trên hosting này. Trước khi deploy cần chọn transport phù hợp và nghiệm thu riêng theo [giới hạn Render](https://render.com/docs/free#other-limitations). Bản code hiện dùng SMTP; hỗ trợ một provider API HTTPS sẽ cần triển khai/tích hợp riêng.

## Tạo cấu hình sau khi có tài khoản

1. Đăng ký/đăng nhập tại [Mailtrap](https://mailtrap.io/).
2. Mở Email Sandbox / Sandboxes, chọn sandbox của bạn.
3. Trong Integration, chọn SMTP; lấy host, port, username, password riêng của sandbox.
4. Điền vào `backend/.env` local hoặc Environment của Render. Không commit và không gửi mật khẩu vào chat.

```dotenv
MAIL_MAILER=smtp
MAIL_SCHEME=smtp
MAIL_HOST=sandbox.smtp.mailtrap.io
MAIL_PORT=2525
MAIL_USERNAME=<username-cua-sandbox>
MAIL_PASSWORD=<password-cua-sandbox>
MAIL_FROM_ADDRESS=hello@badminton.example
MAIL_FROM_NAME="Badminton Shop"
QUEUE_CONNECTION=sync
```

Dùng đúng thông số trong Integration nếu tài khoản cung cấp giá trị khác. Laravel của dự án đọc MAIL_SCHEME; không cần sửa file config chung. Với SMTP hỗ trợ STARTTLS, thư viện mail sẽ thương lượng TLS; không tắt kiểm tra chứng chỉ.

Sandbox thu thư vào dashboard để kiểm thử, không tự gửi tới Gmail thật. Muốn gửi người dùng thật cần Email Live Sending, xác minh domain và cấu hình riêng. Tham khảo [SMTP Integration](https://docs.mailtrap.io/email-sandbox/setup/sandbox-smtp-integration) và [Email Sandbox](https://mailtrap.io/email-sandbox/).

## Chạy local/server

Sau khi điền env, chạy trong backend:

```shell
php artisan config:clear
php artisan migrate
```

Nếu dùng Docker API, biến môi trường trong Compose có thể ưu tiên hơn backend/.env; xác nhận môi trường của container bằng hướng dẫn chạy database của nhóm, rồi recreate API. Không đưa mật khẩu vào compose.yaml có commit. Render đọc biến Environment trên dashboard, không tự đọc `.env.render` trên laptop.

Mặc định `sync` phù hợp demo: gửi sau commit trong request, không cần worker. Lỗi SMTP không rollback đơn/OTP, nhật ký còn pending/failed. Nếu đổi sang database queue, cần tiến trình worker riêng:

```shell
php artisan queue:work --tries=3 --timeout=40
```

Giữ APP_KEY ổn định. Worker phải dùng cùng cấu hình database/mail/APP_KEY; restart worker sau đổi env. Không đổi sang async queue trên server khi chưa có worker.

## Cách kiểm tra

- Admin → **Gửi email** → **Gửi email kiểm tra** → xem trạng thái sent và thư trong sandbox.
- `/forgot-password` → nhập email user có thật → mở sandbox lấy OTP → xác minh → đổi mật khẩu → token cũ phải bị từ chối.
- Gửi lại OTP sau cooldown; mã trước không dùng được. Không chụp ảnh OTP còn hạn hoặc mật khẩu SMTP vào tài liệu.
- Với module đơn/thanh toán, chủ M06/M05 nối [hợp đồng EmailService](IMPLEMENTATION.md) rồi test nhận thư đúng một lần trong đường đi bình thường, không tạo thư khi transaction rollback.

Nếu thiếu cấu hình, bảng vẫn cho thấy pending/failed cùng thông báo chung. Đây không phải bằng chứng đã gửi Mailtrap thành công. Không dùng MAIL_MAILER=log cho OTP.

## Đăng ký bắt buộc nhập mã từ hộp thư thật của khách

Luồng mới: khách nhập thông tin/email → yêu cầu đăng ký tạm (HTTP 202) → gửi mã → khách nhập OTP → tạo tài khoản (HTTP 201). Chưa đúng mã thì không có tài khoản hoặc token. OTP đăng ký và quên mật khẩu độc lập; không dùng lẫn mã.

Cấu hình Render trước đây đã điền là **Mailtrap Sandbox**; preview local hiện chuyển sang Gmail SMTP. Sandbox thu email vào dashboard để thử, không đáp ứng việc mọi khách nhận mã ở Gmail/Outlook của họ. Không thể chỉ đổi tên người gửi để biến Sandbox thành gửi thật.

Để gửi thật bằng Mailtrap, vào **Email Live Sending → Sending Domains**, thêm và xác minh domain bạn sở hữu theo DNS do Mailtrap cung cấp; sau đó dùng cấu hình live trong Integration. Username/password live khác Sandbox; MAIL_FROM_ADDRESS phải thuộc domain đã được phép gửi. Không dùng địa chỉ mẫu hello@badminton.example khi gửi production. Nếu chưa có domain, cần chọn dịch vụ/tài khoản gửi thật khác và cấu hình trước khi nghiệm thu khách hàng.

Nguồn: [Mailtrap Sandbox](https://docs.mailtrap.io/email-sandbox/overview), [Email API/SMTP và domain gửi](https://docs.mailtrap.io/getting-started). Không ghi khóa live, SMTP password hoặc OTP còn hạn vào tài liệu/ảnh.

Sau khi nạp môi trường và deploy code/migration mới, tạo tài khoản bằng một email thật chưa tồn tại; phải nhận được thư, nhập mã rồi mới đăng nhập. Thử cả sai mã, mã hết hạn, gửi lại và dùng lại mã. Bộ test tự động dùng Mail fake/database riêng. Bổ sung 28/12: đã có OTP đăng ký thật được Gmail nhận và người dùng xác nhận tới hộp thư; bản Render chưa nhận thay đổi này.

## Thời hạn OTP

Theo yêu cầu cập nhật 28/12/2026, mã OTP đăng ký và quên mật khẩu có hiệu lực 60 giây kể từ lúc phát hành. Từ mốc 60 giây, server từ chối mã; cần gửi lại mã mới. Nội dung email và bộ đếm đăng ký thống nhất 60 giây. Thời gian gửi lại tối thiểu vẫn là 60 giây.
