# M03 — Duyệt yêu cầu sản phẩm

**Phụ trách chính: Vũ (TV2).**

**Actor:** Nhân viên, Admin.

## Phạm vi

- Nhân viên gửi yêu cầu thêm/sửa/ngừng bán, lưu dữ liệu cũ và đề xuất.
- Theo dõi trạng thái, hủy khi chờ; gửi lại đề xuất bị từ chối.
- Admin so sánh, duyệt/từ chối kèm lý do và lưu lịch sử.

## Thư mục làm việc chính thức

- **Backend:** [backend/app/Modules/ProductApprovals/](../../../backend/app/Modules/ProductApprovals/)
- **Frontend:** [frontend/src/modules/product-approvals/](../../../frontend/src/modules/product-approvals/)
- `docs/` tại đây chỉ chứa hợp đồng API, thiết kế, ảnh và nội dung báo cáo. Không đặt code runtime ở thư mục tài liệu.

## Phối hợp

M02: áp dụng catalog; M10: quyền Admin/Nhân viên; M07: không tự tăng tồn qua phê duyệt.

## Tiêu chí nghiệm thu riêng

Chưa duyệt không đổi catalog; nhân viên không tự duyệt hoặc sửa yêu cầu người khác; không áp dụng trùng; từ chối có lý do.

## Triển khai và bàn giao

- [Checklist của Vũ (TV2)](../../../TODO.md#tv2--m03-m14): việc chi tiết và bằng chứng tiến độ.
- [Quy trình phối hợp và điều kiện hoàn thành](../../TEAM-WORKFLOW.md): cấu trúc code, kiểm tra phạm vi và nghiệm thu chung.
- [Phân công nhóm](../../../README.md#phân-công-cho-5-thành-viên).
