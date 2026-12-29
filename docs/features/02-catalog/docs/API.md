# M02 — Hợp đồng API Sản phẩm, danh mục và thương hiệu

Base URL: `/api/v1` · Xác thực quản trị: Bearer token Laravel Sanctum.

## Phân quyền theo actor

| Actor | Quyền |
|---|---|
| Khách vãng lai | Xem danh mục/hãng đang hoạt động, thông tin shop, tìm/lọc/sắp xếp/phân trang sản phẩm đang bán, xem chi tiết sản phẩm (kèm biến thể, ảnh, thông số, sản phẩm liên quan, đánh giá đã duyệt). Mọi API `/admin/*` trả `401`. |
| Khách hàng | Như khách vãng lai; mọi API `/admin/*` trả `403`. |
| Nhân viên | Xem danh sách/chi tiết sản phẩm trong `/admin/products`; thêm/sửa/xóa sản phẩm tạo **yêu cầu chờ Admin duyệt** (`202`, không thay đổi dữ liệu thật); **không** quản lý danh mục, hãng, ảnh (403) và **không** tự duyệt yêu cầu. |
| Admin | Toàn quyền CRUD danh mục, hãng, sản phẩm, biến thể, ảnh; ẩn/hiện/ngừng kinh doanh; duyệt yêu cầu nhân viên (qua M03). |

## API công khai

### `GET /categories`, `GET /brands`
Trả về danh sách danh mục / thương hiệu có `is_active = true`, sắp theo tên.

### `GET /shop-info`
Thông tin shop: `name`, `address`, `phone`, `email`, `hours`, `shipping_note` (lấy từ `config('shop.info')`, có mặc định).

### `GET /products`
Query hợp lệ:
- `q`: tìm không phân biệt hoa thường trong `name`, `sku`, `short_description`, `description`.
- `category`, `brand`: `slug` hoặc `id` số.
- `min_price`, `max_price`: số không âm.
- `featured`: boolean (`1/0`, `true/false`).
- `sort`: `newest` (mặc định), `price_asc`, `price_desc`, `name`, `name_desc`.
- `per_page`: 1–50 (mặc định 12); `page`: ≥ 1.

Chỉ trả sản phẩm `status = active` (không gồm `draft`, `pending`, `inactive`, `out_of_stock`). Kết quả phân trang Laravel chuẩn (`data`, `current_page`, `total`, `per_page`, `last_page`), mỗi sản phẩm kèm `category`, `brand`, `variants.inventory`, `images`.

### `GET /products/{slug|id}`
- Nhận `slug` hoặc `id` số của sản phẩm `status = active`; không tồn tại/ngừng bán trả `404`.
- Trả `data` gồm thông tin sản phẩm, `category`, `brand`, `variants.inventory` (tình trạng còn hàng), `images`, `specs`, `thumbnail`.
- `reviews`: chỉ đánh giá M09 `status = approved`, kèm `user:id,name,avatar`.
- `rating_summary`: `{average, count, distribution: {"1".."5"}}` tính từ đánh giá đã duyệt (đánh giá ẩn/chờ duyệt không tính).
- `related`: tối đa 4 sản phẩm `active` khác cùng danh mục (ưu tiên `is_featured`).

## API quản trị sản phẩm (Admin + Nhân viên)

Middleware: `auth:sanctum`, `role:ADMIN,EMPLOYEE`.

### `GET /admin/products`
Query: `q` (tên/SKU), `status`, `category_id`, `brand_id`, `per_page` (1–50, mặc định 15). Trả phân trang kèm `category`, `brand`, `variants.inventory`, `images`.

### `GET /admin/products/{id}`
Xem chi tiết sản phẩm (kể cả sản phẩm ẩn/ngừng bán).

### `POST /admin/products`
- Admin: tạo ngay (`201`). Nhân viên: tạo yêu cầu `ProductApprovalRequest` loại `create` (`202`), sản phẩm chưa được tạo.
- Body:
```json
{
  "category_id": 1,
  "brand_id": 1,
  "name": "Yonex Astrox 100ZZ",
  "slug": "yonex-astrox-100zz",
  "sku": "VOT-YX-100ZZ",
  "short_description": "...",
  "description": "...",
  "base_price": 4890000,
  "status": "active",
  "is_featured": true,
  "thumbnail": "products/astrox.jpg",
  "specs": {"weight_class": "4U", "balance": "head_heavy"},
  "variants": [
    {"sku": "VOT-YX-100ZZ-4U", "name": "4U G5", "price": 4690000, "quantity": 10, "color": "Đen/Vàng", "weight_grams": 83, "grip_size": "G5", "is_active": true}
  ],
  "images": [
    {"path": "products/astrox-1.jpg", "variant_id": null, "is_primary": true, "sort_order": 0}
  ]
}
```
- Quy tắc:
  - `slug` bỏ trống → tự sinh từ `name` duy nhất; `sku` sản phẩm và `sku` biến thể (không phân biệt hoa thường) là duy nhất toàn hệ thống.
  - `status`: `draft|pending|active|inactive|out_of_stock`.
  - `variants.*.id` (khi sửa) phải thuộc đúng sản phẩm.
  - `images[].variant_id` phải thuộc đúng sản phẩm; ảnh đầu tiên tự thành ảnh chính nếu chưa có ảnh chính.
  - `base_price ≥ 0`; `rating`/mô tả dài tối đa 2000 ký tự cho mô tả ngắn; đường dẫn ảnh tối đa 500 ký tự.

### `PUT|PATCH /admin/products/{id}`
- Admin: cập nhật ngay (`200`), có thể cập nhật từng phần; nhân viên: tạo yêu cầu `update` (`202`), dữ liệu gốc không đổi.
- Hỗ trợ đồng bộ `variants` (giữ biến thể có `id`, thêm mới, mềm các biến thể vắng mặt), thay danh sách `images`, cập nhật `status` (`active` lần đầu tự đặt `published_at`).

### `DELETE /admin/products/{id}`
- Admin:
  - Sản phẩm **chưa phát sinh đơn hàng**: chuyển `inactive` + xóa mềm (`200`), biến mất khỏi cửa hàng.
  - Sản phẩm **đã có `order_items`**: chỉ chuyển `status = inactive` (giữ dữ liệu lịch sử, không xóa), trả message nêu rõ.
- Nhân viên: tạo yêu cầu `delete` (`202`).

## API quản trị danh mục, thương hiệu, ảnh (chỉ Admin)

Middleware: `auth:sanctum`, `role:ADMIN`. Nhân viên/khách/customer đều `403`; khách vãng lai `401`.

### Danh mục
- `GET /admin/categories`: query `q` (tên/slug), `is_active`, `with_trashed`, `only_trashed`, `per_page` (1–100, mặc định 50). Trả phân trang kèm `parent`, `products_count`.
- `GET /admin/categories/{category}`: chi tiết + `products_count`.
- `POST /admin/categories`: `name` bắt buộc; `slug` tùy chọn (tự sinh, duy nhất), `parent_id`, `description`, `image`, `is_active`.
- `PUT|PATCH /admin/categories/{category}`: cập nhật từng phần; chặn `parent_id` tự tham chiếu hoặc tạo vòng lặp cấp bậc (422).
- `DELETE /admin/categories/{category}`: chặn xóa (422) nếu danh mục còn sản phẩm; ngược lại xóa mềm.

### Thương hiệu
- `GET /admin/brands`: query `q` (tên/slug), `is_active`, `per_page` (1–100, mặc định 50); kèm `products_count`.
- `GET /admin/brands/{brand}`: chi tiết + `products_count`.
- `POST /admin/brands`: `name` bắt buộc; `slug` tùy chọn (duy nhất), `logo`, `description`, `is_active`.
- `PUT|PATCH /admin/brands/{brand}`: cập nhật từng phần.
- `DELETE /admin/brands/{brand}`: chặn xóa (422) nếu hãng còn sản phẩm; ngược lại xóa.

### Ảnh & video sản phẩm
- `GET /admin/products/{product}/images`: danh sách ảnh/video sắp theo `sort_order`, `id`.
- `POST /admin/products/{product}/images`: hỗ trợ cả **upload tệp ảnh/video thật (`multipart/form-data`, trường `file`: ảnh `jpeg/jpg/png/webp/gif` hoặc video `mp4/webm/mov` ≤ 10MB, lưu vào `public/products/{product_id}/...` trả về `/storage/products/...`)** lẫn JSON `path` (`required_without:file`); kèm `variant_id`, `is_primary`, `sort_order`. Ảnh tĩnh `is_primary = true` sẽ bỏ ảnh chính cũ và đồng bộ `product.thumbnail`; ảnh tĩnh đầu tiên tự thành ảnh chính; video không bao giờ ghi đè `product.thumbnail` để card sản phẩm luôn hiển thị ảnh tĩnh ổn định.
- `PUT|PATCH /admin/products/{product}/images/{image}`: đổi `path`, `variant_id`, `is_primary`, `sort_order`. Tệp không thuộc sản phẩm → `404`; bỏ ảnh chính sẽ tự chuyển ảnh chính sang ảnh kế tiếp (nếu còn) và đồng bộ `product.thumbnail`.
- `DELETE /admin/products/{product}/images/{image}`: xóa ảnh/video (và xóa tệp tương ứng trên disk `public` nếu là tệp upload); nếu xóa ảnh chính thì ảnh tĩnh kế tiếp thành ảnh chính (hoặc `thumbnail = null` nếu chỉ còn video). Sai sản phẩm → `404`.

## Schema & dữ liệu seed

- Bảng hiện có từ migration `2026_12_15_180003_create_catalog_tables.php`: `categories`, `brands`, `products`, `product_variants`, `product_images` (không đổi schema lịch sử).
- `Catalog\Database\Seeders\ModuleSeeder` (chạy sau `DemoDataSeeder`) nạp **dữ liệu thật và hình ảnh thật từ nguồn ShopVNB / hãng** (Yonex, Victor, Li-Ning, Mizuno — đã xác minh sống `HTTP 200 image/*`), xóa sạch toàn bộ ảnh `products/placeholder-*`:
  - Làm giàu mô tả thật cho 6 danh mục và 4 thương hiệu.
  - Cập nhật mô tả, `specs` kỹ thuật chi tiết (vợt, giày, quả cầu, áo, balo/túi vợt, phụ kiện) và ảnh thật khớp đúng từng model cho đủ 11 sản phẩm nền, đồng thời bổ sung thêm 4 sản phẩm thật phổ biến (`Yonex Arcsaber 11 Pro`, `Yonex Nanoflare 700 Pro`, `Li-Ning Halbertec 8000`, `Dây cước căng vợt Yonex BG65`) → tổng **15 sản phẩm thật, 24 ảnh thật (100% khớp đúng từng model, 0 placeholder)**; idempotent khi seed lặp lại.
