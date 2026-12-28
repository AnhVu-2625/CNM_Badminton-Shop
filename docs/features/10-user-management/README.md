# M10 — Quản lý người dùng

**Phụ trách chính: Mỹ (TV1).**

**Actor:** Admin, Nhân viên tra cứu khách hàng.

## Phạm vi

- Admin CRUD khách hàng/nhân viên, khóa/mở, xóa mềm và lịch sử mua.
- Gán vai trò/quyền kho/đơn; nhân viên không tự đổi quyền.
- Nhân viên chỉ tra cứu thông tin khách trong phạm vi nghiệp vụ; không hiển thị mật khẩu.

## Thư mục làm việc chính thức

- **Backend:** [backend/app/Modules/UserManagement/](../../../backend/app/Modules/UserManagement/)
- **Frontend:** [frontend/src/modules/user-management/](../../../frontend/src/modules/user-management/)
- `docs/` tại đây chỉ chứa hợp đồng API, thiết kế, ảnh và nội dung báo cáo. Không đặt code runtime ở thư mục tài liệu.

## Phối hợp

M01: xác thực/khóa/thu hồi quyền; M06/M07: quyền đơn/kho; cả nhóm: ma trận 4 actor.

## Tiêu chí nghiệm thu riêng

Nhân viên/khách không có API quản lý tài khoản; thay quyền có hiệu lực ở yêu cầu tiếp theo; phân biệt khóa và xóa mềm; giữ lịch sử đơn.

## Triển khai và bàn giao

- [Checklist của Mỹ (TV1)](../../../TODO.md#tv1--m01-m10-m11): việc chi tiết và bằng chứng tiến độ.
- [Quy trình phối hợp và điều kiện hoàn thành](../../TEAM-WORKFLOW.md): cấu trúc code, kiểm tra phạm vi và nghiệm thu chung.
- [Phân công nhóm](../../../README.md#phân-công-cho-5-thành-viên).

## Code và hướng dẫn của Mỹ

- [Triển khai, hợp đồng API và bàn giao](docs/IMPLEMENTATION.md).
