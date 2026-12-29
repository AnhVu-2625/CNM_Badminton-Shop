# M11 — Gửi email — Mailtrap

**Phụ trách chính: Mỹ (TV1).**

**Actor:** Hệ thống gửi cho khách và người yêu cầu OTP.

## Phạm vi

- Email OTP, chào mừng, xác nhận đơn và thay đổi trạng thái.
- Email nhắc thay cước theo lựa chọn khách; template và queue/retry.
- Mailtrap Sandbox, không hardcode secret; gửi lỗi không làm hỏng đơn.

## Thư mục làm việc chính thức

- **Backend:** [backend/app/Modules/Email/](../../../backend/app/Modules/Email/)
- **Frontend:** [frontend/src/modules/email/](../../../frontend/src/modules/email/)
- `docs/` tại đây chỉ chứa hợp đồng API, thiết kế, ảnh và nội dung báo cáo. Không đặt code runtime ở thư mục tài liệu.

## Phối hợp

M01: OTP/đăng ký; M05/M06: sự kiện đơn/thanh toán; M14: lịch nhắc và tùy chọn nhận mail.

## Tiêu chí nghiệm thu riêng

Email nhận được trong Mailtrap; OTP đúng hạn; retry không gửi trùng; lỗi SMTP không rollback đơn đã tạo hợp lệ.

## Triển khai và bàn giao

- [Checklist của Mỹ (TV1)](../../../TODO.md#tv1--m01-m10-m11): việc chi tiết và bằng chứng tiến độ.
- [Quy trình phối hợp và điều kiện hoàn thành](../../TEAM-WORKFLOW.md): cấu trúc code, kiểm tra phạm vi và nghiệm thu chung.
- [Phân công nhóm](../../../README.md#phân-công-cho-5-thành-viên).

## Code và hướng dẫn của Mỹ

- [Triển khai, hợp đồng API và bàn giao](docs/IMPLEMENTATION.md).
- [Cấu hình dịch vụ ngoài](docs/SETUP.md).
