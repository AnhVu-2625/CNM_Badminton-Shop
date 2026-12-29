# M07: API tồn kho

Khả dụng = `quantity - reserved_quantity`, cùng định nghĩa với đặt hàng (M04) và báo cáo (M13).

| Phương thức | Đường dẫn | Ghi chú |
| --- | --- | --- |
| GET | `/admin/inventory` | Lọc `q`, `category` (slug), `state` (`low` dưới ngưỡng, `ok` đủ tồn, `out` hết hàng), `sort` (`low`, `name`, `updated`), `page`, `per_page` tối đa 50. Kèm `counts`, `summary` và `can_receive`. Mã đã ngừng bán không tính là dưới ngưỡng |
| GET | `/admin/inventory/{id}` | Một mã kèm 20 biến động gần nhất (route mới) |
| POST | `/admin/inventory/receipts` | `{items: [{variant_id, quantity}], note?}`, tối đa 50 mã, mỗi mã từ 1 đến 10.000. Admin hoặc nhân viên có quyền `manage_inventory` (route mới) |

Phiếu nhập chạy trong một transaction, khóa dòng tồn theo thứ tự `id` như lúc đặt hàng, và ghi `stock_transactions` loại `import` cho từng mã. Một mã sai thì cả phiếu không được ghi.
