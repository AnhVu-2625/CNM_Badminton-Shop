# M09 — Đánh giá sản phẩm

**Phụ trách chính: Quốc (TV5).**

**Actor:** Khách hàng đã mua, Admin, Khách xem công khai.

## Phạm vi

- Chấm sao/nhận xét sản phẩm thuộc đơn đã hoàn thành.
- Khách xem đánh giá của mình; Admin ẩn/hiện nhận xét không phù hợp.
- Hiển thị đánh giá công khai theo trạng thái được phép.

## Thư mục làm việc chính thức

- **Backend:** [backend/app/Modules/Reviews/](../../../backend/app/Modules/Reviews/)
- **Frontend:** [frontend/src/modules/reviews/](../../../frontend/src/modules/reviews/)
- `docs/` tại đây chỉ chứa hợp đồng API, thiết kế, ảnh và nội dung báo cáo. Không đặt code runtime ở thư mục tài liệu.

## Phối hợp

M01: user; M02: sản phẩm; M06: đơn/dòng đơn hoàn thành; M10: quyền kiểm duyệt.

## Tiêu chí nghiệm thu riêng

Chưa mua/chưa hoàn thành không đánh giá; không sửa đánh giá người khác; nhận xét ẩn không lộ công khai; chốt quy tắc chống đánh giá trùng.

## Triển khai và bàn giao

- [Checklist của Quốc (TV5)](../../../TODO.md#tv5--m02-m09-m12): việc chi tiết và bằng chứng tiến độ.
- [Quy trình phối hợp và điều kiện hoàn thành](../../TEAM-WORKFLOW.md): cấu trúc code, kiểm tra phạm vi và nghiệm thu chung.
- [Phân công nhóm](../../../README.md#phân-công-cho-5-thành-viên).
