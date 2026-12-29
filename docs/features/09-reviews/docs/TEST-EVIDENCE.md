# M09 — Bằng chứng kiểm thử Backend

Lệnh chạy:

```bash
cd backend
php artisan test app/Modules/Reviews/Tests/Feature/ReviewPolicyTest.php
```

Kết quả ngày 21/12/2026: **7 test, 110 assertion — PASS**.

## 4 actor được phủ

| Actor | Kịch bản kiểm chứng |
|---|---|
| Khách vãng lai | Chỉ thấy đánh giá `approved` qua `GET /products/{slug|id}/reviews` và `GET /products/{slug}`; `hidden`/`pending` không lộ; tổng điểm chỉ tính `approved`; sản phẩm ngừng bán/không tồn tại trả 404; mọi API ghi/kiểm duyệt trả 401. |
| Khách hàng | Tạo đánh giá chỉ với dòng đơn `completed` của chính mình; bị chặn khi: đơn chưa hoàn thành (422), đơn người khác (403), `product_id` lệch dòng đơn (422), rating ngoài 1–5 hoặc >5 ảnh (422), đánh giá trùng cùng dòng đơn (422); xem `mine` gồm cả `hidden`; `eligible` chỉ còn dòng đơn chưa đánh giá; sửa đổi làm đánh giá về `pending`; sửa đánh giá đang `hidden` vẫn giữ `hidden`; không sửa/xóa được đánh giá người khác (403); xóa đánh giá của mình thành công. |
| Nhân viên | Gọi `GET /admin/reviews` và `PATCH /admin/reviews/{id}/status` đều bị 403; không sửa/xóa được đánh giá khách hàng (403). |
| Admin | Xem toàn bộ đánh giá kể cả chờ duyệt/đang ẩn; lọc theo `status`, `rating`, `product_id`, `q`; phân trang `per_page`; ẩn/hiện/duyệt lại; trạng thái sai 422; ẩn xong đánh giá không còn ở API công khai và không tính tổng điểm; xóa đánh giá vi phạm được. |

## Kiểm tra kiến trúc / phạm vi

- `python3 scripts/check-module-structure.py` → **PASS** (14 module đủ, tự nạp).
- `python3 scripts/check-module-ownership.py --member TV5 --worktree` → chỉ còn cảnh báo file Word gốc `Dac_ta_chuc_nang_ban_cuoi.docx` untracked (không đưa vào git); toàn bộ file sửa/thêm thuộc phạm vi TV5 (`backend/app/Modules/Reviews/` và `backend/app/Modules/Catalog/Http/Controllers/CatalogController.php`, `docs/features/09-reviews/`).
- Lưu ý tích hợp: sau khi thêm 8 route M09, `backend/tests/Feature/ModuleArchitectureTest.php` (file dùng chung) cần được người điều phối tích hợp cập nhật kiểm tra số route (trước đây hardcode 39, tổng hiện tại 47) — không sửa trong commit M09 để tránh xung đột phạm vi chung.
