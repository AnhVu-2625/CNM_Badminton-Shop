# Đối chiếu cấu hình sau merge — 30/12/2026

Kết quả dưới đây là cấu hình thực tế của backend local ở cổng 8001. Chỉ ghi trạng thái có/thiếu, không ghi khóa, mật khẩu hoặc số tài khoản. Có cấu hình không đồng nghĩa nhà cung cấp đã xác nhận khóa còn hiệu lực.

| Chức năng | Biến cần thiết | Trạng thái local |
| --- | --- | --- |
| Laravel và PostgreSQL | APP_KEY, DB_CONNECTION và DB_URL hoặc DB_HOST/PORT/DATABASE/USERNAME/PASSWORD | Có APP_KEY; kết nối PostgreSQL thành công |
| Email/OTP | MAIL_MAILER, MAIL_HOST, MAIL_PORT, MAIL_USERNAME, MAIL_PASSWORD, MAIL_FROM_ADDRESS và MAIL_SCHEME phù hợp | SMTP đã có cấu hình; không gửi thư thật trong lượt kiểm tra này |
| Google | GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI | Đã có cấu hình; không đăng nhập nhà cung cấp trong lượt kiểm tra này |
| Facebook | FACEBOOK_CLIENT_ID, FACEBOOK_CLIENT_SECRET, FACEBOOK_REDIRECT_URI | Thiếu cả ba ở runtime local; còn phụ thuộc xác minh Meta |
| Chatbot AI — TV5/Quốc | CHATBOT_API_KEY; CHATBOT_PROVIDER, CHATBOT_BASE_URL, CHATBOT_MODEL theo nhà cung cấp | Thiếu khóa; ba thông số còn lại đang dùng mặc định. Chatbot chạy rule-based, không phải AI provider thật |
| Stripe — TV4/Thu | STRIPE_KEY, STRIPE_SECRET, STRIPE_WEBHOOK_SECRET | Thiếu cả ba; lựa chọn Stripe đang tắt |
| Chuyển khoản — M04/M05 | BANK_TRANSFER_BANK, BANK_TRANSFER_ACCOUNT_NUMBER, BANK_TRANSFER_ACCOUNT_NAME | Thiếu cả ba; lựa chọn chuyển khoản đang tắt |
| COD | Không cần khóa dịch vụ ngoài | Đang bật |

## File và tài nguyên ngoài Git

- Code hiện đọc khóa qua biến môi trường. Không tìm thấy yêu cầu nạp một file JSON service account, PEM hay file API key riêng cho các tích hợp trên.
- `.env` thật được Git bỏ qua theo chủ đích. `backend/.env` trên máy Windows chưa có SMTP/Google/Stripe/Facebook đầy đủ và không phải file cấu hình của container local hiện đang chạy. Container có bản cấu hình riêng trong volume; vì vậy cần kiểm tra runtime thay vì chỉ nhìn file trong editor.
- `.env.render` trên máy có Google và SMTP nhưng thiếu nhóm Chatbot, Stripe, Facebook và chuyển khoản. Đây chỉ là file local, không chứng minh trạng thái Environment trên Render. APP_URL và FRONTEND_URL được script Render lấy từ RENDER_EXTERNAL_URL khi dịch vụ khởi động.
- Bổ sung biến CHATBOT_* và BANK_TRANSFER_* còn thiếu vào `backend/.env.example`, để thành viên clone code biết những biến cần cấu hình. File mẫu không chứa khóa thật. Thành viên phụ trách cần điền vào môi trường chạy hoặc bàn giao qua kênh bí mật của nhóm; không commit `.env` hoặc đặt khóa backend trong VITE_*.
- Storage local ban đầu thiếu `storage/app/public` và `public/storage`. Đã tạo thư mục và chạy `storage:link`; kiểm tra lại xác nhận thư mục ghi được và liên kết tồn tại. Dockerfile web cũng tạo các tài nguyên này cho image mới. Không xóa hoặc ghi đè file tải lên hiện hữu.
- Media tải lên không nằm trong Git. Muốn giữ media qua lần deploy/recreate cần persistent storage hoặc object storage. Cấu hình Render hiện tại chưa khai báo disk; không thể coi chỉ merge source là đã đồng bộ media.

## Triển khai và tác vụ định kỳ

- `render.yaml` trước đây trỏ nhánh `my`; đã đổi thành `main`. Dashboard Render của dịch vụ đang tồn tại chưa được truy cập, nên chưa xác nhận nhánh triển khai thực tế hay các biến môi trường từ xa đã cập nhật.
- Sửa Vite để chấp nhận cả VITE_API_URL tuyệt đối khi chạy local và `/api/v1` khi build image Render. Đã kiểm tra production build với giá trị tương đối này.
- Local chỉ chạy web server, không có tiến trình scheduler. Repo đã định nghĩa nhắc căng cước mỗi giờ và hết hạn Stripe mỗi phút trong `backend/routes/console.php`, nhưng cần tiến trình scheduler/cron để chạy định kỳ. Script web Render hiện chỉ khởi động Apache; không thấy cron service trong blueprint. Không khởi động scheduler trên dữ liệu thật trong lượt audit vì có thể gửi nhắc hẹn hoặc thay đổi đơn hàng.
- Local dùng QUEUE_CONNECTION=sync, vì vậy gửi thư đồng bộ không cần queue worker riêng. Khi chuyển sang queue database cần worker theo hướng dẫn M11.

[Kết quả runtime đã che khóa](runtime-config-audit.json). Kiểm tra này không gọi API AI, không thanh toán, không gửi OTP và không xác nhận cấu hình trên máy riêng của thành viên khác hoặc Render.
