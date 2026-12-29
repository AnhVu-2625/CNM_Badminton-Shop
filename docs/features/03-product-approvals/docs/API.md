# M03: API danh sách yêu cầu duyệt

| Phương thức | Đường dẫn | Ghi chú |
| --- | --- | --- |
| GET | `/admin/product-approvals` | Lọc `status`, `type`, `q` (tên, SKU hoặc mã `PD-0241`), `page`, `per_page` tối đa 50. Kèm `counts` theo trạng thái và `summary` (`pending`, `today`, `rejected`, `approved_week`). Nhân viên chỉ thấy yêu cầu của mình |
| GET | `/admin/product-approvals/{id}` | Chi tiết kèm `histories` |
| POST | `/admin/product-approvals/{id}/approve` | Chỉ Admin. Không ghi đè tồn kho. 422 nếu đã xử lý, sản phẩm đã xóa hoặc trùng SKU; 409 nếu sản phẩm đã được sửa sau khi gửi yêu cầu |
| POST | `/admin/product-approvals/{id}/reject` | Chỉ Admin, `reason` bắt buộc. Giao diện dùng cho nút "Từ chối, yêu cầu sửa" |
| POST | `/admin/product-approvals/{id}/cancel` | Người gửi hoặc Admin hủy yêu cầu đang chờ |

Màn hình so sánh `old_data` với `proposed_data` và chỉ hiện những mục thực sự thay đổi.
