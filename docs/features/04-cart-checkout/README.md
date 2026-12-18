# M04 — Giỏ hàng và đặt hàng

**Phụ trách chính: Huyền (TV3).**

**Actor:** Khách vãng lai, Khách hàng.

## Phạm vi

- Giỏ tạm, giỏ tài khoản, thêm/sửa/xóa và gộp giỏ khi đăng nhập.
- Khách vãng lai phải đăng nhập để đặt hàng; chọn địa chỉ, mã giảm giá và phương thức.
- Backend tính lại tổng tiền và kiểm tra tồn trong transaction; không tin giá từ FE.

## Thư mục làm việc chính thức

- **Backend:** [backend/app/Modules/CartCheckout/](../../../backend/app/Modules/CartCheckout/)
- **Frontend:** [frontend/src/modules/cart-checkout/](../../../frontend/src/modules/cart-checkout/)
- `docs/` tại đây chỉ chứa hợp đồng API, thiết kế, ảnh và nội dung báo cáo. Không đặt code runtime ở thư mục tài liệu.

## Phối hợp

M01: phiên/địa chỉ; M05: thanh toán; M06: tạo đơn; M07: tồn; M08: mã; M14: căng cước theo dòng.

## Tiêu chí nghiệm thu riêng

Giỏ không lẫn giữa user; gộp đúng; đặt vượt tồn bị chặn; sửa giá từ trình duyệt không đổi số tiền Backend.

## Triển khai và bàn giao

- [Checklist của Huyền (TV3)](../../../TODO.md#tv3--m04-m06-m13): việc chi tiết và bằng chứng tiến độ.
- [Quy trình phối hợp và điều kiện hoàn thành](../../TEAM-WORKFLOW.md): cấu trúc code, kiểm tra phạm vi và nghiệm thu chung.
- [Phân công nhóm](../../../README.md#phân-công-cho-5-thành-viên).
