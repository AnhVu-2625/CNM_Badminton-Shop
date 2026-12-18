# M06 — Đơn hàng

**Phụ trách chính: Huyền (TV3).**

**Actor:** Khách hàng, Nhân viên, Admin.

## Phạm vi

- Khách xem đơn của mình và gửi yêu cầu hủy khi hợp lệ.
- Nhân viên xử lý theo quyền/đơn được phân công; Admin quản lý toàn bộ.
- Trạng thái chuyển hợp lệ; lịch sử thao tác; ngoại lệ hủy đơn có căng cước.

## Thư mục làm việc chính thức

- **Backend:** [backend/app/Modules/Orders/](../../../backend/app/Modules/Orders/)
- **Frontend:** [frontend/src/modules/orders/](../../../frontend/src/modules/orders/)
- `docs/` tại đây chỉ chứa hợp đồng API, thiết kế, ảnh và nội dung báo cáo. Không đặt code runtime ở thư mục tài liệu.

## Phối hợp

M04: tạo đơn; M05: thanh toán/hoàn tiền; M07: tồn; M11: sự kiện mail; M09: quyền đánh giá; M14: căng cước.

## Tiêu chí nghiệm thu riêng

Không đọc/sửa đơn user khác; chặn chuyển trạng thái tùy ý; hủy không hoàn kho hai lần; tổng tiền sau thanh toán không bị sửa.

## Triển khai và bàn giao

- [Checklist của Huyền (TV3)](../../../TODO.md#tv3--m04-m06-m13): việc chi tiết và bằng chứng tiến độ.
- [Quy trình phối hợp và điều kiện hoàn thành](../../TEAM-WORKFLOW.md): cấu trúc code, kiểm tra phạm vi và nghiệm thu chung.
- [Phân công nhóm](../../../README.md#phân-công-cho-5-thành-viên).
