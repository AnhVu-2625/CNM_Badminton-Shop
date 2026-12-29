# M02: API quản trị sản phẩm và dữ liệu thật

Mọi route `admin/*` cần đăng nhập với vai trò Admin hoặc Nhân viên.

| Phương thức | Đường dẫn | Ghi chú |
| --- | --- | --- |
| GET | `/admin/products` | Lọc `q` (tên, SKU), `category` (slug), `status` (`active`, `inactive` là mọi trạng thái không bán, `pending` là có yêu cầu chờ duyệt, hoặc một trạng thái cụ thể), `sort` (`updated`, `name`, `price_asc`, `price_desc`), `page`, `per_page` tối đa 50. Kèm `counts` theo ô tìm và danh mục, `summary` của toàn shop, `has_pending_request` ở từng sản phẩm |
| POST | `/admin/products` | Admin tạo ngay (201). Nhân viên gửi yêu cầu duyệt (202) |
| PUT | `/admin/products/{id}` | Gửi `slug` để giữ đường dẫn. Phải gửi đủ `variants` kèm `id` và mọi thuộc tính: phân loại không có trong danh sách bị xóa, thuộc tính không gửi bị đặt trống. `quantity` chỉ dùng cho phân loại mới, tồn của phân loại cũ đổi qua M07. Gửi `seen_updated_at` để nhận 409 `PRODUCT_CHANGED` khi người khác vừa sửa |
| DELETE | `/admin/products/{id}` | Xóa mềm. Nhân viên gửi yêu cầu duyệt |

SKU sản phẩm hoặc phân loại đã được dùng (kể cả ở sản phẩm đã xóa) trả về 422 có thông báo.

## Dữ liệu sản phẩm thật

- Dữ liệu: `backend/app/Modules/Catalog/Database/Data/products.json`, 174 sản phẩm (vợt, giày, quần áo, cầu, balo, phụ kiện) của 28 thương hiệu, gồm Yonex, Li-Ning, Victor, Mizuno, Hundred, Kumpoo, Apacs, Kawasaki, Ba Sao, Hải Yến... Thứ tự trong file là thứ tự hiển thị ở cửa hàng, mỗi sản phẩm có trường `source` là trang nguồn. Ảnh: `frontend/public/images/products/` (tối đa 640px, dùng cho danh sách) và bản lớn cùng tên trong `large/` (tối đa 1200px, đã cắt viền trắng, dùng cho trang chi tiết). Thêm sản phẩm thì thêm cả hai ảnh.
- Giá bán, giá niêm yết và thông số lấy từ shopvnb.com ngày 29/12/2026. Ảnh lấy từ yonex.com (11 sản phẩm), victorsport.com (Victor Master Ace), còn lại từ shopvnb.com.
- Trang nguồn ghi khoảng giá (ví dụ 4.599.000 - 5.099.000₫) thì shop lấy giá cao, là mức khớp với giá niêm yết của trang. Yonex Nanoflare 700 Pro lấy giá bản "Có bảo hành".
- Victor Master Ace không tìm được giá bán tại Việt Nam nên để ngừng bán.
- **Số lượng tồn là số mẫu**, không phải số thật của cửa hàng nào. Cỡ giày, cỡ áo và một số phân loại vợt là dải cỡ phổ biến khi trang nguồn không ghi rõ.
- Ảnh thuộc bản quyền của hãng và VNB, dùng cho đồ án. Muốn kinh doanh thật phải xin phép hoặc tự chụp.
- "Áo Yonex Tournament" và "Balo Victor BR9212" là sản phẩm mẫu chưa tìm được sản phẩm thật tương ứng nên được chuyển sang ngừng bán. Đơn cũ vẫn giữ, và hiện ảnh của mẫu gần giống cùng hãng (áo Yonex 10555EX, balo Victor BR5043 AM).
- Bản demo (`npm run dev:demo`) dùng chung ảnh này; một số tên trong demo là tên chung nên dùng ảnh mẫu gần giống.

Nạp vào database cục bộ (chạy lại nhiều lần không đổi tồn kho, nhưng ghi đè giá và mô tả đã sửa tay):

```powershell
docker compose --profile tools run --rm php php artisan db:seed --force --class="App\Modules\Catalog\Database\Seeders\RealCatalogSeeder"
```

`db:seed` đầy đủ cũng nạp dữ liệu này. Khi chạy test thì bỏ qua, vì test dựa vào bộ dữ liệu mẫu nhỏ.
- Hết hàng: `GET /products` luôn xếp sản phẩm hết hàng (mọi phân loại đang bán có `quantity <= reserved_quantity`) xuống cuối, với mọi kiểu `sort`. Cửa hàng làm mờ các sản phẩm này; trang chi tiết khóa phân loại đã hết và khóa nút mua khi hết toàn bộ.
