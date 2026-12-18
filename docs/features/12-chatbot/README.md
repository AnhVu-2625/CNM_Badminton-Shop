# M12 — Chatbot trợ lý

**Phụ trách chính: Quốc (TV5).**

**Actor:** Khách vãng lai, Khách hàng.

## Phạm vi

- Tích hợp API mô hình ngôn ngữ, tư vấn theo trình độ/ngân sách/thương hiệu kèm link.
- Hỏi đáp thông tin shop và chính sách; xử lý câu ngoài phạm vi/lỗi dịch vụ.
- Tra cứu giá/tồn từ DB; chỉ đơn của user đăng nhập; không tự bịa dữ liệu.

## Thư mục làm việc chính thức

- **Backend:** [backend/app/Modules/Chatbot/](../../../backend/app/Modules/Chatbot/)
- **Frontend:** [frontend/src/modules/chatbot/](../../../frontend/src/modules/chatbot/)
- `docs/` tại đây chỉ chứa hợp đồng API, thiết kế, ảnh và nội dung báo cáo. Không đặt code runtime ở thư mục tài liệu.

## Phối hợp

M01: user hiện tại; M02/M07: catalog/tồn; M06: đơn của mình; M14: bộ quy tắc gợi ý chung.

## Tiêu chí nghiệm thu riêng

Không lộ đơn người khác khi đổi mã đơn/prompt; không bịa giá/tồn; lỗi model có phản hồi phù hợp; API key chỉ ở Backend.

## Triển khai và bàn giao

- [Checklist của Quốc (TV5)](../../../TODO.md#tv5--m02-m09-m12): việc chi tiết và bằng chứng tiến độ.
- [Quy trình phối hợp và điều kiện hoàn thành](../../TEAM-WORKFLOW.md): cấu trúc code, kiểm tra phạm vi và nghiệm thu chung.
- [Phân công nhóm](../../../README.md#phân-công-cho-5-thành-viên).
