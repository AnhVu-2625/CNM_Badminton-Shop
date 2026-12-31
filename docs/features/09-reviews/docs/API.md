# M09 — Hợp đồng API Đánh giá sản phẩm

Base URL: `/api/v1` · Xác thực: Bearer token Laravel Sanctum.

## Phân quyền theo actor

| Actor | Quyền |
|---|---|
| Khách vãng lai | Xem đánh giá **đã duyệt** của sản phẩm đang bán (`GET /products/{product}/reviews`). Không gọi được các API cần đăng nhập (401). |
| Khách hàng | Xem đánh giá công khai; xem đánh giá của mình; xem sản phẩm đủ điều kiện đánh giá; tạo/sửa/xóa đánh giá **của chính mình** trên dòng sản phẩm thuộc đơn **đã hoàn thành** của mình. |
| Nhân viên | Như khách hàng; **không** được kiểm duyệt/xem danh sách kiểm duyệt (403). |
| Admin | Xem toàn bộ đánh giá (kể cả chờ duyệt/đang ẩn), ẩn/hiện/duyệt lại; xóa đánh giá vi phạm. |

## Endpoint

### 1. `GET /products/{product}/reviews` — công khai
- `{product}`: `slug` hoặc `id` số của sản phẩm đang có `status = active`.
- Query: `page` (mặc định 1), `per_page` (1–50, mặc định 10), `rating` (1–5, tùy chọn), `has_images` (`1|true`, tùy chọn lọc đánh giá có đính kèm ảnh/video).
- Chỉ trả các đánh giá `status = approved`; sản phẩm không tồn tại/ngừng bán trả `404`.
- `summary` gồm `average`, `count`, `with_images_count`, `distribution` (`1..5`).

```json
{
  "current_page": 1,
  "data": [
    {
      "id": 1,
      "user_id": 3,
      "product_id": 1,
      "order_item_id": 1,
      "rating": 5,
      "content": "Sản phẩm chính hãng, giao nhanh.",
      "images": ["reviews/anh-1.jpg"],
      "status": "approved",
      "created_at": "...",
      "updated_at": "...",
      "user": {"id": 3, "name": "Khách Hàng Demo", "avatar": null}
    }
  ],
  "total": 1,
  "per_page": 10,
  "last_page": 1,
  "summary": {
    "average": 5,
    "count": 1,
    "distribution": {"1": 0, "2": 0, "3": 0, "4": 0, "5": 1}
  }
}
```

`GET /products/{slug|id}` của M02 cũng chỉ nhúng `data.reviews` là đánh giá `approved` và trả `data.rating_summary` cùng cấu trúc `average/count/distribution`; đánh giá `pending`/`hidden` không xuất hiện công khai.

### 2. `GET /reviews/mine` — Khách hàng đã đăng nhập
- Query: `page`, `per_page` (1–50, mặc định 10).
- Trả **tất cả** đánh giá của user hiện tại (kể cả `pending`, `hidden`), kèm `product`, `orderItem.order` (mã đơn, trạng thái).

### 3. `GET /reviews/eligible` — Khách hàng đã đăng nhập
- Trả các dòng sản phẩm (`order_items`) thuộc đơn `completed` của user hiện tại **chưa được đánh giá** (chưa có review theo `order_item_id`).
- Dùng cho form đánh giá sau mua.

```json
{
  "data": [
    {
      "id": 1,
      "order_id": 1,
      "product_id": 1,
      "product_name": "Yonex Astrox 100ZZ",
      "order": {"id": 1, "code": "ORD-DEMO-0001", "status": "completed", "user_id": 3},
      "product": {"id": 1, "name": "Yonex Astrox 100ZZ", "slug": "yonex-astrox-100zz", "thumbnail": null}
    }
  ]
}
```

### 3b. `POST /reviews/images` — Khách hàng đã đăng nhập tải ảnh/video đính kèm
- `multipart/form-data`, trường `image`: ảnh (`jpg/jpeg/png/webp`) hoặc video (`mp4/webm/mov`) tối đa `10MB`, lưu vào `storage/app/public/reviews/`.
- Trả `201`: `{ "data": { "path": "/storage/reviews/...", "kind": "image" | "video" }, "message": "..." }`.

### 4. `POST /reviews` — Khách hàng tạo đánh giá
Body:
```json
{
  "order_item_id": 1,
  "product_id": 1,
  "rating": 5,
  "content": "Nhận xét (tùy chọn, tối đa 2000 ký tự)",
  "images": ["reviews/anh-1.jpg"]
}
```
- `rating`: số nguyên 1–5 (bắt buộc). `images`: tối đa 5 đường dẫn, mỗi đường dẫn tối đa 500 ký tự.
- Quy tắc nghiệp vụ:
  - `order_item_id` phải thuộc đơn có `user_id = người gửi` (nếu đơn người khác → `403`).
  - Đơn phải có `status = completed` (nếu chưa hoàn thành → `422`).
  - `product_id` phải khớp `order_items.product_id` (nếu lệch → `422`).
  - Mỗi người chỉ được đánh giá **1 lần cho mỗi dòng sản phẩm** (`unique(user_id, order_item_id)`); trùng → `422` lỗi `order_item_id`.
- Tạo thành công trả `201`, đánh giá mới có `status = approved` (Admin có thể ẩn sau).

### 5. `PUT|PATCH /reviews/{review}` — Khách hàng sửa đánh giá của mình
Body (chỉ các trường muốn sửa): `rating`, `content`, `images`.
- Không phải chủ sở hữu → `403`.
- Khi nội dung/điểm/ảnh-video thay đổi:
  - Đánh giá đang `hidden` → **giữ `hidden`** (không tự mở khóa đánh giá bị Admin ẩn do vi phạm).
  - Còn lại → **hiển thị công khai ngay (`approved`)**, không cần chờ duyệt.
- Không có trường nào thay đổi → trả nguyên trạng `200`.

### 6. `DELETE /reviews/{review}` — xóa đánh giá
- Chủ sở hữu được xóa đánh giá của mình; Admin được xóa đánh giá vi phạm.
- Người khác (kể cả nhân viên) → `403`. Thành công: `200 {"message": "Đã xóa đánh giá."}`.

### 7. `GET /admin/reviews` — Admin xem/duyệt danh sách
Middleware: `auth:sanctum` + `role:ADMIN` (nhân viên/khách hàng 403; chưa đăng nhập 401).
- Query: `status` (`pending|approved|hidden`), `product_id`, `rating` (1–5), `q` (tìm trong nội dung, tên/email người đánh giá), `page`, `per_page` (1–50, mặc định 15).
- Trả phân trang toàn bộ đánh giá kèm `product`, `user`, `orderItem.order`.

### 8. `PATCH /admin/reviews/{review}/status` — Admin ẩn/hiện/duyệt
Body: `{"status": "pending" | "approved" | "hidden"}`.
- `hidden`: ẩn công khai (không xuất hiện ở API công khai, không tính tổng/trung bình điểm).
- `approved`: hiện công khai và tính vào tổng điểm.
- `pending`: chờ duyệt (không công khai, không tính điểm).
- Trạng thái khác → `422`; không phải Admin → `403`.

## Schema bổ sung
Migration `backend/app/Modules/Reviews/Database/Migrations/2026_12_21_000001_add_images_to_reviews_table.php` thêm cột `images JSON NULL` vào bảng `reviews` hiện có (không sửa migration lịch sử). Model `Review` cast `images` thành array.

## Dữ liệu mẫu
`Reviews\Database\Seeders\ModuleSeeder` tạo 1 đánh giá `approved` cho dòng đơn `completed` đầu tiên của dữ liệu demo (nếu có), phục vụ hiển thị công khai.
