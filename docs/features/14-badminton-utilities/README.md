# M14 — Tư vấn và tiện ích cầu lông

**Phụ trách chính: Vũ (TV2).**

**Actor:** Khách vãng lai, Khách hàng, Nhân viên, Admin cấu hình.

## Phạm vi

- Trắc nghiệm chọn vợt theo trình độ/lối chơi/lực tay/ngân sách, gợi ý 3 mẫu còn hàng có lý do.
- So sánh 2–3 vợt bằng bảng/radar chuẩn hóa; tư vấn size theo bảng từng hãng.
- Chọn cước/mức căng/phí theo dòng đơn; giới hạn mức căng, trừ tồn cước, quy tắc hủy đặc biệt.
- Gợi ý mua kèm; khai số buổi/tuần, bật/tắt nhắc thay cước; tính lịch từ ngày hoàn thành.
- Admin cấu hình thông số vợt, loại cước/phí, size, sản phẩm liên quan.

## Thư mục làm việc chính thức

- **Backend:** [backend/app/Modules/BadmintonUtilities/](../../../backend/app/Modules/BadmintonUtilities/)
- **Frontend:** [frontend/src/modules/badminton-utilities/](../../../frontend/src/modules/badminton-utilities/)
- `docs/` tại đây chỉ chứa hợp đồng API, thiết kế, ảnh và nội dung báo cáo. Không đặt code runtime ở thư mục tài liệu.

## Phối hợp

M02: specs/biến thể/cấu hình; M04/M06: dòng đơn căng cước; M07: tồn cước; M11: nhắc; M12: quy tắc gợi ý chung.

## Tiêu chí nghiệm thu riêng

Không vượt mức căng vợt; phí/tồn cước khớp đơn; đơn căng cước hủy trước xác nhận; gợi ý còn hàng; lịch nhắc 1/2/3 tháng theo tần suất, tắt là ngừng gửi.

## Triển khai và bàn giao

- [Checklist của Vũ (TV2)](../../../TODO.md#tv2--m03-m14): việc chi tiết và bằng chứng tiến độ.
- [Quy trình phối hợp và điều kiện hoàn thành](../../TEAM-WORKFLOW.md): cấu trúc code, kiểm tra phạm vi và nghiệm thu chung.
- [Phân công nhóm](../../../README.md#phân-công-cho-5-thành-viên).
