# M10 — Quản lý người dùng — Mỹ (TV1)

## Kết quả

Admin có CRUD tài khoản, tìm theo tên/email/username/điện thoại, lọc vai trò/trạng thái và phân trang. Có phân vai CUSTOMER/EMPLOYEE/ADMIN, khóa/mở tài khoản. Xóa mềm giữ liên kết lịch sử đơn hàng. Nhân viên chỉ dùng endpoint tra cứu khách hàng đã có, không được quản trị user.

FE thật: `/admin/users` (Admin) và `/employee/customers` (Nhân viên). Sau đăng nhập, M01 điều hướng đến trang tương ứng; thanh điều hướng riêng TV1 có liên kết Hồ sơ / Người dùng / Gửi email / Tổng quan. Form tạo/sửa, kiểm tra lỗi, xác nhận xóa, trạng thái chờ, bảng cuộn trên điện thoại. Bản demo trình duyệt cũ được giữ trong DemoPeoplePanel.tsx; chế độ API dùng PeoplePanel.tsx mới.

## API `/api/v1`

Tất cả endpoint `/admin/users` và `/admin/roles` yêu cầu Bearer token + role ADMIN ở backend.

| Method | Đường dẫn | Ý nghĩa |
|---|---|---|
| GET | `/admin/users?q=&role=&status=&page=&per_page=` | Danh sách `{data,total,current_page,last_page,...}`; per_page tối đa 50 |
| GET | `/admin/users/{id}` | Chi tiết `data` |
| POST | `/admin/users` | Tạo name, email, password/confirmation, role; username/phone/status tùy chọn |
| PUT | `/admin/users/{id}` | Sửa các trường trên; bỏ password để giữ mật khẩu |
| DELETE | `/admin/users/{id}` | Xóa mềm và thu hồi token |
| GET | `/admin/roles` | Danh sách vai trò |
| GET | `/admin/customers` | Endpoint cũ cho ADMIN/EMPLOYEE, giữ nguyên nghiệp vụ |

Payload user dùng hợp đồng M01: roles là mảng tên, không trả password. 401 chưa đăng nhập; 403 sai vai trò; 404 user không còn tồn tại; 422 validation hoặc vi phạm Admin cuối cùng.

Không cho xóa/khóa/hạ quyền **Admin đang hoạt động cuối cùng**. Các thay đổi admin được serialize bằng row lock trên role ADMIN, kết hợp transaction. Khóa/xóa/thay vai trò/đổi mật khẩu thu hồi token; sửa tên với vai trò giữ nguyên không thu hồi token ngoài ý muốn. Cơ chế này được kiểm thử qua API; không chỉ ẩn nút ở frontend.

## File và dữ liệu

- `backend/app/Modules/UserManagement/Http/Controllers/UserController.php`, `Routes/api.php`.
- Model User vẫn thuộc M01 (cùng Mỹ sở hữu); hook status/delete thu hồi phiên.
- Dùng users, roles, user_roles hiện có; migration riêng M10 bổ sung `user_permission_settings` cho quyền nhân viên. Không sửa seeder chung của nhóm.
- FE: `frontend/src/modules/user-management/pages/{PeoplePanel,DemoPeoplePanel}.tsx`.

## Nghiệm thu

Kiểm thử PostgreSQL: sai vai trò, CRUD/tìm kiếm/xóa mềm, Admin cuối cùng, token sau khóa/thay quyền, nhân viên chỉ tra cứu khách hàng. Kết quả nằm trong bộ TV1 41 tests / 372 assertions. Chạy browser thực với API riêng và chụp UI desktop/mobile; [bằng chứng TV1](../../01-authentication/docs/VERIFICATION.md).

Không sửa middleware dùng chung hoặc controller của các thành viên khác. Các module kiểm quyền ở server theo vai trò hiện có, không tin role gửi trong request.


## Bổ sung độc lập ngày 28/12/2026

### Lịch sử mua của khách (Admin)

`GET /api/v1/admin/users/{id}/purchase-history?page=1&per_page=10` (tối đa 50).
Trả danh sách phân trang gồm mã đơn, trạng thái đơn/thanh toán, tổng tiền, ngày tạo/đặt, số dòng hàng; kèm `customer` và `summary` (`orders_count`, `completed_count`, `completed_total`). Tổng là tổng giá trị đơn hoàn tất, chưa khấu trừ hoàn tiền; không gọi đó là số tiền thực thu. Có thể đọc lịch sử của khách/đơn đã xóa mềm. Không trả địa chỉ, ghi chú nội bộ hoặc payload thanh toán.

Liên kết bằng `orders.user_id`, không dùng email để suy đoán đơn của khách vãng lai. Chỉ Admin được truy cập, nhân viên/khách bị từ chối ở API. Trên `/admin/users`, nút **Lịch sử mua** nằm ở dòng khách hàng; bảng cuộn ngang trong màn hình nhỏ, có phân trang và trạng thái rỗng/lỗi.

### Phân quyền nhân viên (Admin)

| Method | API | Nội dung |
|---|---|---|
| GET | `/admin/permissions` | Quyền nghiệp vụ có thể gán |
| GET | `/admin/users/{id}/permissions` | Quyền hiệu lực và cấu hình riêng |
| PUT | `/admin/users/{id}/permissions` | Body `{"permissions":["manage_orders","manage_inventory"]}` |
| GET | `/auth/permissions` | Quyền hiệu lực của chính tài khoản đang đăng nhập |

`permissions: []` thu hồi tất cả quyền nghiệp vụ. Chưa có cấu hình riêng thì dùng mặc định của vai trò EMPLOYEE. Chỉ gán cho EMPLOYEE; không thể dùng API này cấp quyền quản lý người dùng hay duyệt sản phẩm. Admin không bị hạ quyền qua API này; khách không nhận quyền nhân viên. Khi đổi quyền thực sự, thu hồi token; gửi lại cấu hình giống hệt không thu hồi phiên. Đổi vai trò xóa cấu hình cũ để không tái sử dụng quyền sau này. Tài khoản khóa/xóa không có quyền hiệu lực.

Migration mới: `app/Modules/UserManagement/Database/Migrations/2026_12_28_180001_create_user_permission_settings_table.php`. Có unique FK user_id và danh sách quyền JSON. Chỉ thêm bảng, không chỉnh bảng đơn/kho.

**Bàn giao tích hợp bắt buộc:** M10 đã có `User::hasPermission()` và `App\Modules\UserManagement\Http\Middleware\EnsurePermission`. Chủ sở hữu M06/M07 gắn middleware vào route nghiệp vụ cần kiểm soát, sau `auth:sanctum` và role hiện có:

```php
->middleware(\App\Modules\UserManagement\Http\Middleware\EnsurePermission::class.':manage_orders')
```

Với kho dùng `manage_inventory`. Middleware đọc quyền hiện tại từ database, trả 401/403, không tin quyền từ frontend. Không sửa `bootstrap/app.php` hay route/controller của thành viên khác. **Do chưa gắn vào các route kho/đơn đó, chưa nghiệm thu phân quyền xuyên các module.** Kiểm thử M10 dùng route probe gắn đúng middleware thật để chứng minh cho phép/từ chối và thu hồi phiên.

### Kiểm chứng

Bộ TV1 sau bổ sung: **50 tests, 461 assertions** trên PostgreSQL test riêng. Giao diện được kiểm tra bằng Playwright với API giả lập: chọn/lưu đúng quyền, mở lịch sử khách, không tràn ngang ở 1440px và 390px. Đây là kiểm tra UI riêng; kiểm thử API/DB nằm trong PHPUnit, không thay bằng dữ liệu demo.

Ảnh: [Phân quyền desktop](permissions-1440.png), [Phân quyền mobile](permissions-390.png), [Lịch sử desktop](history-1440.png), [Lịch sử mobile](history-390.png).
