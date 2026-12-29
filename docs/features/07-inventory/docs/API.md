# M07: API tồn kho

Khả dụng = `quantity - reserved_quantity`, cùng định nghĩa với đặt hàng (M04) và báo cáo (M13).

| Phương thức | Đường dẫn | Ghi chú |
| --- | --- | --- |
| GET | `/admin/inventory` | Lọc `q`, `category` (slug), `state` (`low` dưới ngưỡng, `ok` đủ tồn, `out` hết hàng), `sort` (`low`, `name`, `updated`), `page`, `per_page` tối đa 50. Kèm `counts`, `summary` và `can_receive`. Mã đã ngừng bán không tính là dưới ngưỡng |
| GET | `/admin/inventory/{id}` | Một mã kèm 20 biến động gần nhất (route mới) |
| POST | `/admin/inventory/receipts` | `{items: [{variant_id, quantity}], note?}`, tối đa 50 mã, mỗi mã từ 1 đến 10.000. Header `Idempotency-Key` (tùy chọn): gửi lại cùng mã trong 24 giờ không cộng kho lần nữa. Admin hoặc nhân viên có quyền `manage_inventory` (route mới) |
| POST | `/admin/inventory/transactions` | `{variant_id, type: "adjust", quantity, expected_quantity?, note}`. Sửa số lượng cho khớp kho thực tế; `quantity` là phần chênh lệch, âm là giảm. Cùng quyền với nhập kho. Trả 409 `STOCK_CHANGED` kèm `quantity` mới nếu số lượng đã đổi so với `expected_quantity`, 422 nếu thấp hơn số đang giữ cho đơn (route mới) |

Sửa số lượng ghi `stock_transactions` loại `adjust` kèm lý do và người sửa. Việc này không tạo đơn và không tính doanh thu; hàng bán trực tiếp nên lập đơn tại quầy (M04) để kho tự trừ.

Phiếu nhập chạy trong một transaction, khóa dòng tồn theo thứ tự `id` như lúc đặt hàng, và ghi `stock_transactions` loại `import` cho từng mã. Một mã sai thì cả phiếu không được ghi.
