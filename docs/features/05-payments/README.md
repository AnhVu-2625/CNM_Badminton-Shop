# M05 — Thanh toán

**Phụ trách chính: Thu (TV4).**

**Actor:** Khách hàng, Admin.

## Phạm vi

- COD và Stripe test; tạo phiên thanh toán từ tổng tiền Backend.
- Xác minh chữ ký webhook, chống xử lý trùng, xử lý lỗi/hết hạn và cập nhật thanh toán.
- Admin hoàn tiền đơn Stripe hợp lệ; không lưu dữ liệu thẻ.

## Thư mục làm việc chính thức

- **Backend:** [backend/app/Modules/Payments/](../../../backend/app/Modules/Payments/)
- **Frontend:** [frontend/src/modules/payments/](../../../frontend/src/modules/payments/)
- `docs/` tại đây chỉ chứa hợp đồng API, thiết kế, ảnh và nội dung báo cáo. Không đặt code runtime ở thư mục tài liệu.

## Phối hợp

M04/M06: snapshot tổng tiền/trạng thái; M07: giữ hoặc trừ/hoàn tồn đúng quy tắc; M11: email sau thanh toán; M13: doanh thu/hoàn tiền.

## Tiêu chí nghiệm thu riêng

Webhook sai chữ ký bị chặn, webhook lặp không trừ kho/gửi mail lặp; hủy/hết hạn hợp lệ; hoàn tiền đối soát được.

## Triển khai và bàn giao

- [Checklist của Thu (TV4)](../../../TODO.md#tv4--m05-m07-m08): việc chi tiết và bằng chứng tiến độ.
- [Quy trình phối hợp và điều kiện hoàn thành](../../TEAM-WORKFLOW.md): cấu trúc code, kiểm tra phạm vi và nghiệm thu chung.
- [Phân công nhóm](../../../README.md#phân-công-cho-5-thành-viên).
