# Đưa website lên Render để xem bằng điện thoại

## Mô hình

Một Web Service chạy Docker phục vụ React và Laravel trên cùng địa chỉ HTTPS; PostgreSQL dùng Neon đang có. Frontend build với `/api/v1`, vì vậy không gọi localhost từ điện thoại và không phải ghép hai domain. `render.yaml` cấu hình gói Free tại Singapore, nhánh `my`.

Đây là bản triển khai phục vụ đồ án. Có cấu hình triển khai không có nghĩa 14 module đã hoàn thiện hoặc dịch vụ đã online. Hiện cần chủ tài khoản đăng ký và liên kết GitHub trước khi triển khai.

Đã kiểm tra image production trên máy ngày 19/12/2026: build React/Laravel thành công; health, trang chủ và tải lại `/login`, `/products`, `/admin`, `/employee` hoạt động; API đọc 11 sản phẩm Neon; đăng nhập, thông tin user và đăng xuất đạt. Image không chứa file môi trường local hoặc package Boost dành cho phát triển. Chưa triển khai lên tài khoản Render.

## 1. Tạo tài khoản

1. Mở https://dashboard.render.com/register.
2. Chọn đăng nhập bằng GitHub, dùng tài khoản có quyền vào repository `AnhVu-2625/CNM_Badminton-Shop`.
3. Hoàn tất xác minh nếu được yêu cầu; chọn workspace Hobby. Không chọn gói trả phí. Nếu bị yêu cầu thanh toán, dừng lại để kiểm tra lựa chọn.

## 2. Tạo website sau khi code triển khai đã được push

1. Dashboard → New → Blueprint.
2. Kết nối GitHub, cấp quyền repository cần triển khai; chọn repository dự án và nhánh `my`.
3. Blueprint đọc `render.yaml` từ gốc repository. Kiểm tra Web Service `badminton-shop`, Free, Singapore.
4. Điền `APP_KEY` và `DB_URL` bằng giá trị trong `.env.render` trên máy đã chuẩn bị. File này bị Git bỏ qua; không gửi vào chat/PR. `APP_KEY` phải ổn định giữa các lần redeploy. `DB_URL` là URL Neon có TLS.
5. Kiểm tra thông tin trước khi bấm Deploy Blueprint; đợi build và health check `/up` thành công.
6. Mở URL HTTPS Render cấp, sau đó thử bằng điện thoại qua 4G/Wi-Fi khác. Tên URL thực tế phụ thuộc tên service khả dụng, không có URL công khai trước khi tạo dịch vụ.

## 3. Kiểm tra khi triển khai

- Trang chủ, `/products`, `/login` và tải lại trang trực tiếp hoạt động.
- `/api/v1/products` trả JSON và sản phẩm từ Neon; `/up` trả HTTP 200.
- Đăng nhập, phân quyền, đăng xuất; không có lỗi mixed content hoặc gọi localhost trong Network.
- Trước khi công khai bản có quyền quản trị, đổi mật khẩu tài khoản mẫu sang mật khẩu riêng; không dùng `Password@123` cho quản trị online.
- File môi trường không vào Git/image. Không chạy seed/reset/fresh khi build hoặc khởi động; database đã có dữ liệu. Chạy migration mới như một tác vụ phát hành có backup sau khi schema được duyệt.

## 4. Giới hạn của bản miễn phí

Render Free có thể ngủ sau 15 phút không truy cập, lần mở lại mất khoảng một phút. Dữ liệu filesystem cục bộ không bền qua restart/redeploy; ảnh upload mới cần object storage trước khi dùng lâu dài. Các ảnh được đóng gói sẵn trong source vẫn theo image. Database nằm trên Neon độc lập.

`QUEUE_CONNECTION=sync`: tác vụ được xử lý ngay trong request; chưa có worker hoặc scheduler. Cần cấu hình riêng Mailtrap, OAuth, Stripe test và AI trước khi kiểm thử các tích hợp đó; không coi chúng đã hoạt động chỉ vì deploy thành công. Callback OAuth/webhook Stripe phải dùng URL HTTPS thực tế sau deploy.

## Các file triển khai

- `render.yaml`: service và danh sách biến môi trường.
- `docker/web/Dockerfile`: build React + Laravel bằng Apache/PHP.
- `docker/web/public.htaccess`: tách route API và đường dẫn React.
- `docker/web/start.sh`: nạp cấu hình production; không tự đổi APP_KEY hay dữ liệu.
- `.dockerignore`: loại secrets, vendor, node_modules và dữ liệu local khỏi Docker context.

## Tài liệu chính thức

- [Render Free](https://render.com/docs/free)
- [Render Docker](https://render.com/docs/docker)
- [Blueprint](https://render.com/docs/blueprint-spec)
