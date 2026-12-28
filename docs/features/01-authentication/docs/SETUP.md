# M01 — Tạo cấu hình Google/Facebook sau

Google client đã được tạo và người dùng xác nhận đăng nhập thật thành công. Facebook vẫn chưa qua xác minh tài khoản Meta (cập nhật 28/12/2026), chưa có App ID/Secret để bật đăng nhập thật. Không thể sửa code để thay thế bước xác minh tài khoản của Meta. Hướng dẫn dưới đây dùng khi tạo/thay cấu hình. Có thể dùng đăng nhập username/password trước. Không đưa client secret vào chat, source code hoặc GitHub. Điền vào `backend/.env` (local) hoặc Environment của Render (server).

## Google

1. Vào [Google Cloud Console](https://console.cloud.google.com/), tạo/chọn project.
2. Trong Google Auth Platform, thiết lập tên ứng dụng, email liên hệ, Audience và tài khoản test nếu đang thử nghiệm.
3. Vào Clients, tạo OAuth client loại **Web application**. Thêm đúng Authorized redirect URI của backend:
   - Local mặc định: `http://localhost:8000/api/v1/auth/google/callback`
   - Bản xem thử TV1: `http://localhost:8001/api/v1/auth/google/callback`
   - Server: `https://badminton-shop-ss5t.onrender.com/api/v1/auth/google/callback`
4. Điền ID/secret riêng vào môi trường. Redirect URI phải khớp địa chỉ đã đăng ký.

```dotenv
GOOGLE_CLIENT_ID=<client-id-cua-ban>
GOOGLE_CLIENT_SECRET=<client-secret-cua-ban>
GOOGLE_REDIRECT_URI=http://localhost:8000/api/v1/auth/google/callback
```

Nguồn: [Google OAuth cho ứng dụng web server](https://developers.google.com/identity/protocols/oauth2/web-server).

## Facebook

Tạo ứng dụng tại [Meta for Developers](https://developers.facebook.com/), chọn use case đăng nhập Facebook phù hợp với tài khoản. Thêm cấu hình đăng nhập web và callback HTTPS của server dưới phần redirect URI. Giao diện quản trị có thể thay đổi; làm theo [tài liệu Facebook Login web](https://developers.facebook.com/docs/facebook-login/web/).

```dotenv
FACEBOOK_CLIENT_ID=<app-id>
FACEBOOK_CLIENT_SECRET=<app-secret>
FACEBOOK_REDIRECT_URI=https://badminton-shop-ss5t.onrender.com/api/v1/auth/facebook/callback
```

Trong chế độ phát triển, kiểm tra bằng tài khoản có vai trò/tester của ứng dụng. Điều kiện công khai ứng dụng/quyền email cần đối chiếu trong dashboard Meta của bạn. Không khẳng định đã đăng nhập Facebook thật khi chưa cấu hình.

## Môi trường và nghiệm thu

`APP_URL` là backend, `FRONTEND_URL` là frontend; local dùng cùng hostname `localhost` cho URL/API/callback. `SESSION_DRIVER=file` hoặc database, không dùng array cho OAuth thật. Server dùng HTTPS và session cookie an toàn. Giữ `APP_KEY` ổn định. FE dùng `VITE_API_URL=<backend>/api/v1`; production hiện tại dùng `/api/v1` cùng domain.

Sau khi đổi env, chạy `php artisan config:clear` trong backend, khởi động lại API/worker. Render phải đặt biến ở dashboard rồi redeploy/restart; file `.env.render` trên máy không tự cập nhật server. Không sửa service/route dùng chung để bật OAuth.

Kiểm tra: đăng nhập social mới → CUSTOMER; đăng xuất → social đăng nhập lại; email trùng tài khoản mật khẩu → yêu cầu liên kết; đăng nhập mật khẩu → `/account` → liên kết → social đăng nhập đúng tài khoản; từ chối quyền và callback sai state đều không tạo phiên.

Quên mật khẩu cần [cấu hình Mailtrap của M11](../../11-email/docs/SETUP.md). Đây là bước cấu hình ngoài còn chờ, không nằm trong kết quả fake test.
