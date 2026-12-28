# M01 — Xác thực và tài khoản

**Phụ trách chính: Mỹ (TV1).**

**Actor:** Admin, Nhân viên, Khách hàng, Khách vãng lai.

## Phạm vi

- Đăng ký username/email, đăng nhập mật khẩu, đăng xuất, phiên/token và điều hướng theo vai trò.
- Google/Facebook, liên kết tài khoản có xác thực; không tự cấp quyền nội bộ.
- Quên mật khẩu OTP, đổi mật khẩu, hồ sơ cá nhân và địa chỉ giao hàng.

## Thư mục làm việc chính thức

- **Backend:** [backend/app/Modules/Authentication/](../../../backend/app/Modules/Authentication/)
- **Frontend:** [frontend/src/modules/authentication/](../../../frontend/src/modules/authentication/)
- `docs/` tại đây chỉ chứa hợp đồng API, thiết kế, ảnh và nội dung báo cáo. Không đặt code runtime ở thư mục tài liệu.

## Phối hợp

M10: vai trò/khóa tài khoản; M11: OTP/email; các module khác: hợp đồng user/token và lỗi quyền.

## Tiêu chí nghiệm thu riêng

Sai mật khẩu bị từ chối; khóa tài khoản hoặc hết phiên bị chặn; OTP hết hạn/giới hạn thử; tài khoản social không tự nâng quyền.

## Triển khai và bàn giao

- [Checklist của Mỹ (TV1)](../../../TODO.md#tv1--m01-m10-m11): việc chi tiết và bằng chứng tiến độ.
- [Quy trình phối hợp và điều kiện hoàn thành](../../TEAM-WORKFLOW.md): cấu trúc code, kiểm tra phạm vi và nghiệm thu chung.
- [Phân công nhóm](../../../README.md#phân-công-cho-5-thành-viên).

## Code và hướng dẫn của Mỹ

- [Triển khai, hợp đồng API và bàn giao](docs/IMPLEMENTATION.md).
- [Cấu hình dịch vụ ngoài](docs/SETUP.md).
