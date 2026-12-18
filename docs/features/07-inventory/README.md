# M07 — Kho

**Phụ trách chính: Thu (TV4).**

**Actor:** Admin, Nhân viên được cấp quyền.

## Phạm vi

- Tồn theo từng biến thể và cảnh báo sắp hết.
- Nhập/xuất/điều chỉnh theo quyền; lịch sử số lượng trước/sau, lý do, người thực hiện.
- Phối hợp trừ tồn khi tạo đơn, hoàn khi hủy/hết hạn; chống bán vượt tồn và xử lý lặp.

## Thư mục làm việc chính thức

- **Backend:** [backend/app/Modules/Inventory/](../../../backend/app/Modules/Inventory/)
- **Frontend:** [frontend/src/modules/inventory/](../../../frontend/src/modules/inventory/)
- `docs/` tại đây chỉ chứa hợp đồng API, thiết kế, ảnh và nội dung báo cáo. Không đặt code runtime ở thư mục tài liệu.

## Phối hợp

M02: biến thể; M04/M05/M06: transaction đặt/thanh toán/hủy; M10: quyền kho; M14: tồn cước.

## Tiêu chí nghiệm thu riêng

Hai đơn cạnh tranh không bán quá tồn; tồn không âm; webhook hoặc hủy lặp không trừ/hoàn thêm; giao dịch có lý do và lịch sử.

## Triển khai và bàn giao

- [Checklist của Thu (TV4)](../../../TODO.md#tv4--m05-m07-m08): việc chi tiết và bằng chứng tiến độ.
- [Quy trình phối hợp và điều kiện hoàn thành](../../TEAM-WORKFLOW.md): cấu trúc code, kiểm tra phạm vi và nghiệm thu chung.
- [Phân công nhóm](../../../README.md#phân-công-cho-5-thành-viên).
