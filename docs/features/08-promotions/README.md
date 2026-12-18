# M08 — Khuyến mãi

**Phụ trách chính: Thu (TV4).**

**Actor:** Admin, Nhân viên, Khách hàng.

## Phạm vi

- Admin thêm/sửa/kích hoạt/tạm dừng mã giảm giá và điều kiện/thời hạn.
- Nhân viên tra cứu; khách áp mã khi đặt hàng.
- Backend kiểm tra thời gian, mức tối thiểu, giới hạn sử dụng và số tiền giảm.

## Thư mục làm việc chính thức

- **Backend:** [backend/app/Modules/Promotions/](../../../backend/app/Modules/Promotions/)
- **Frontend:** [frontend/src/modules/promotions/](../../../frontend/src/modules/promotions/)
- `docs/` tại đây chỉ chứa hợp đồng API, thiết kế, ảnh và nội dung báo cáo. Không đặt code runtime ở thư mục tài liệu.

## Phối hợp

M04/M06: tổng đơn và snapshot giảm; M05: số tiền Stripe; M10: quyền quản lý.

## Tiêu chí nghiệm thu riêng

Mã hết hạn/tạm dừng/chưa đủ mức tối thiểu bị từ chối; không giảm quá tổng; người không có quyền không sửa mã.

## Triển khai và bàn giao

- [Checklist của Thu (TV4)](../../../TODO.md#tv4--m05-m07-m08): việc chi tiết và bằng chứng tiến độ.
- [Quy trình phối hợp và điều kiện hoàn thành](../../TEAM-WORKFLOW.md): cấu trúc code, kiểm tra phạm vi và nghiệm thu chung.
- [Phân công nhóm](../../../README.md#phân-công-cho-5-thành-viên).
