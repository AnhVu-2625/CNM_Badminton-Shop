# M07 — Hợp đồng API & Service (Kho)

**Phụ trách:** Thu (TV4)

## 1. Bảng dữ liệu bổ sung
- `stock_transactions` (migration `2026_12_28_000001_add_before_after_to_stock_transactions_table.php`): bổ sung `quantity_before`, `quantity_after`.
- `App\Modules\Inventory\Models\Stocktaking` & `StocktakingItem` (map với bảng `stocktakings`, `stocktaking_items`).

## 2. API Endpoints (`/api/v1`)
| Method | Endpoint | Quyền | Mô tả |
|---|---|---|---|
| `GET` | `/admin/inventory` | `ADMIN`, `EMPLOYEE` | Danh sách tồn theo biến thể (`?low=1`, `?q=...`) |
| `GET` | `/admin/inventory/transactions` | `ADMIN`, `EMPLOYEE` | Lịch sử giao dịch kho (trước/sau, người thực hiện, lý do) |
| `POST` | `/admin/inventory/transactions` | `ADMIN` hoặc `EMPLOYEE` có `manage_inventory` | Nhập (`import`), xuất (`export`), điều chỉnh (`adjust`) chống âm kho |
| `GET` | `/admin/inventory/stocktakings` | `ADMIN`, `EMPLOYEE` | Danh sách phiếu kiểm kê |
| `POST` | `/admin/inventory/stocktakings` | `ADMIN` hoặc `EMPLOYEE` có `manage_inventory` | Tạo phiếu kiểm kê (nháp hoặc hoàn tất ngay) |
| `POST` | `/admin/inventory/stocktakings/{id}/complete` | `ADMIN` hoặc `EMPLOYEE` có `manage_inventory` | Đối soát và chốt kiểm kê vào tồn kho |

## 3. Service cho liên module (`App\Modules\Inventory\Services\InventoryService`)
- `deductForOrder(Order $order, ?int $actorId = null): bool` — Trừ tồn khi tạo đơn (lock theo `variant_id`, chống bán quá tồn và chống trừ lặp).
- `reserveForOrder(Order $order, ?int $actorId = null): bool` — Giữ tồn (`reserved_quantity`) cho đơn chờ thanh toán Stripe.
- `commitReservedForOrder(Order $order, ?int $actorId = null): bool` — Chốt trừ tồn thật khi webhook Stripe xác nhận thành công.
- `releaseForOrder(Order $order, ?int $actorId = null, string $reason = 'Hủy đơn hàng'): bool` — Hoàn tồn/nhả giữ tồn khi hủy hoặc hết hạn thanh toán (idempotent).
