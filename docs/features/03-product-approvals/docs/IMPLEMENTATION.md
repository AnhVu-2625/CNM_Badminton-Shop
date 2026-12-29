# M03 — Hợp đồng và bàn giao luồng duyệt sản phẩm

Chủ module: Vũ (TV2). Hoàn thiện tiếp từ nhánh `AnhVu_M03-M14`, tích hợp Catalog của Quốc và quyền của Mỹ; không chỉnh sửa cây M01/M10/M11. [Kiểm thử và ảnh](../../../verification/flow-review-2026-12-29/README.md).

## API

Tiền tố `/api/v1`, xác thực Bearer token, vai trò ADMIN/EMPLOYEE.

| Phương thức | Đường dẫn | Nội dung |
| --- | --- | --- |
| GET | `/admin/product-approvals` | `status`, `type`, `q`, `page`, `per_page` (1–50); trả pagination và `summary.pending` |
| POST | `/admin/product-approvals` | `type=create/update/delete`, `proposed_data` là object/list rỗng cho delete, `product_id` bắt buộc khi update/delete; `reason` tùy chọn tối đa 1.000 ký tự |
| GET | `/admin/product-approvals/{id}` | Nội dung trước/sau, người gửi, người duyệt và lịch sử |
| POST | `/admin/product-approvals/{id}/approve` | Admin; `note` tùy chọn tối đa 1.000 ký tự |
| POST | `/admin/product-approvals/{id}/reject` | Admin; `reason` bắt buộc tối đa 1.000 ký tự |
| POST | `/admin/product-approvals/{id}/cancel` | Người gửi hoặc Admin; chỉ khi pending |

Nhân viên có quyền hiệu lực `manage_products` còn có thể gửi từ `POST/PUT/DELETE /admin/products...` của M02; nhận HTTP 202 và yêu cầu pending. Admin thao tác Catalog trực tiếp theo hợp đồng M02. Trang `/admin/products` dùng để soạn; `/admin/approvals` theo dõi/xử lý.

## Quy tắc

- Kiểm tra dữ liệu bằng `Catalog/Services/ProductEditor.php` khi gửi và duyệt. Tạo mới cần tên, SKU, danh mục, giá; phiên bản cần SKU riêng và giá hợp lệ. Variant ID phải thuộc sản phẩm; SKU trùng bị chặn. Đề xuất update rỗng bị chặn.
- Nhân viên chỉ liệt kê/xem/hủy yêu cầu của mình; không tự duyệt. M10 kiểm tra quyền hiệu lực khi gửi qua cả hai đầu API.
- Quyết định khóa dòng yêu cầu trong transaction. Sau approved/rejected/cancelled, thao tác lặp trả 422. Rejected lưu lý do ở lịch sử và giữ lý do đề xuất ban đầu, không thay Catalog.
- Lưu snapshot trước thay đổi. Nếu dữ liệu kinh doanh/ảnh/phiên bản thay đổi sau khi gửi, duyệt trả 409 để tránh ghi đè. Nhập/xuất kho không được xem là thay đổi nội dung đề xuất.
- Duyệt thêm/sửa không làm tăng tồn hoặc thay lượng đang giữ; phiên bản mới có tồn bằng 0, nhập kho qua M07. Giữ slug khi không yêu cầu đổi.
- Ngừng bán sản phẩm có đơn chỉ đổi trạng thái inactive; sản phẩm chưa có lịch sử đơn được soft delete. Không xóa lịch sử đơn.
- Lỗi dữ liệu/SKU đã bị chiếm trả 422, thiếu quyền 403; lỗi không để lại sản phẩm/ảnh/lịch sử duyệt một phần.

## Kiểm thử

12 ca M03 và luồng mua hàng tổng hợp đều đạt trong lượt PostgreSQL 280 ca. Trình duyệt đã xác nhận bảng trước/sau, bắt lý do từ chối và duyệt tạo tồn bằng 0. Chưa xuất PDF từ tài liệu này.
