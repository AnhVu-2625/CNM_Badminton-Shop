# M02 — Bằng chứng kiểm thử Backend

Lệnh chạy:

```bash
cd backend
php artisan test app/Modules/Catalog/Tests app/Modules/Reviews/Tests
```

Kết quả ngày 21/12/2026: **19 test, 380 assertion — PASS** (Catalog: 12 test/270 assertion; Reviews: 7 test/110 assertion).

## Phủ theo 4 actor (CatalogApiTest + CatalogLookupTest)

| Actor | Kịch bản kiểm chứng |
|---|---|
| Khách vãng lai | Chỉ thấy danh mục/hãng `is_active`; xem `shop-info`; tìm `q`, lọc `category`/`brand` theo slug hoặc id, khoảng giá, `featured`; sắp xếp `price_asc/price_desc/name/newest`; phân trang; chi tiết theo slug/id kèm ảnh/biến thể/thông số/sản phẩm liên quan; sản phẩm `inactive`/`draft` trả 404; filter sai trả 422; mọi API `/admin/*` trả 401. |
| Khách hàng | Như khách vãng lai; gọi bất kỳ API quản trị nào cũng 403. |
| Nhân viên | Đọc `/admin/products` được; `POST/PUT/DELETE /admin/products` trả `202` và tạo yêu cầu `create/update/delete` ở trạng thái `pending`, sản phẩm/dữ liệu gốc không đổi; không tự duyệt được (403); không truy cập/quản lý danh mục, hãng, ảnh (403). Yêu cầu `create` do Admin duyệt thì sản phẩm mới xuất hiện công khai. |
| Admin | CRUD danh mục: tự sinh slug, trùng slug 422, `parent_id` sai/tự tham chiếu/vòng lặp 422, lọc `q`/`is_active`/`only_trashed`, chặn xóa danh mục còn sản phẩm, xóa mềm danh mục rỗng. CRUD hãng: tự sinh slug, trùng slug 422, lọc/tìm, chặn xóa hãng còn sản phẩm, xóa hãng rỗng. CRUD sản phẩm: tạo kèm biến thể/tồn kho/ảnh/thông số, tự sinh slug; chặn trùng SKU sản phẩm/SKU biến thể (kể cả khác hoa thường)/biến thể sản phẩm khác; validation giá/status/danh mục/ảnh; cập nhật một phần, đồng bộ biến thể & ảnh; CRUD ảnh qua endpoint riêng, tự chuyển ảnh chính, ảnh sản phẩm khác 404; lọc admin `q/status/category_id/brand_id`; xóa mềm sản phẩm chưa có đơn; sản phẩm đã có đơn chỉ chuyển `inactive` và giữ nguyên bản ghi. |

## Dữ liệu seed

`Catalog\Database\Seeders\ModuleSeeder` được kiểm tra chạy 2 lần liên tiếp: 11 sản phẩm demo có `thumbnail`, 2 ảnh/sản phẩm (1 ảnh chính), 22 ảnh tổng; vợt/giày có `specs` chi tiết theo loại; không nhân đôi dữ liệu khi seed lại.

## Kiểm tra phạm vi & tích hợp

- `python3 scripts/check-module-structure.py` → **PASS** (14 module).
- `python3 scripts/check-module-ownership.py --member TV5 --worktree` → mọi file sửa/thêm thuộc `backend/app/Modules/Catalog/`, `backend/app/Modules/Reviews/`, `docs/features/02-catalog/docs/`, `docs/features/09-reviews/docs/`; file Word gốc `Dac_ta_chuc_nang_ban_cuoi.docx` giữ untracked, không commit.
- Thay đổi API: thêm `GET /shop-info`, CRUD `/admin/categories`, `/admin/brands`, `/admin/products/{product}/images`, hỗ trợ `PATCH` cho các route cập nhật sản phẩm/danh mục/hãng/ảnh; thêm `images` JSON cho `reviews` (M09).
- `backend/tests/Feature/ModuleArchitectureTest.php` (file dùng chung) đang hardcode 39 route; tổng route `api/v1` hiện tại là 62. Cần người điều phối tích hợp cập nhật kiểm tra này (ví dụ `assertGreaterThanOrEqual(39, count)` kèm kiểm tra controller/middleware từng route) — không sửa trong commit module để tránh xung đột phạm vi chung.
- Ghi chú phối hợp M03 (ProductApprovals): khi Admin duyệt yêu cầu `create/update` của nhân viên, controller M03 hiện chưa đồng bộ `images` từ `proposed_data`; và yêu cầu `delete` đang xóa mềm kể cả sản phẩm đã có đơn hàng. Đề nghị TV2 rà soát khi tích hợp luồng duyệt (không sửa file M03 trong phạm vi TV5).
