# Danh mục ảnh thật mở rộng

Lệnh nạp bổ sung (chạy từ thư mục `backend`, với `.env` trỏ đúng database muốn bổ sung):

```sh
php artisan db:seed --class="App\Modules\Catalog\Database\Seeders\ExpandedCatalogSeeder"
```

Không chạy `migrate:fresh`, không cần reset database. Seeder riêng này không được tự gọi từ seeder mặc định, để việc khởi tạo dữ liệu và kiểm thử sẵn có của các module giữ nguyên.

## Dữ liệu

- File `backend/app/Modules/Catalog/Database/Data/products.json`: 174 sản phẩm, 6 danh mục, 28 thương hiệu; mỗi mục có URL trang sản phẩm nguồn tại trường `source`. Bộ dữ liệu và ảnh nguồn ShopVNB đã có trong bản snapshot TV3 ở workspace; lần bổ sung này dùng lại dữ liệu, không ghi đè logic Catalog của TV5.
- Có ảnh WebP thật đã lưu tại `frontend/public/images/products/` và bản lớn tại thư mục `large/`. Đã xác minh đọc/giải mã đủ 348 file tương ứng 174 sản phẩm. Database lưu đường dẫn `/images/products/...`; ảnh do frontend phục vụ, không phụ thuộc tải ảnh từ Google/CDN khi khách mở web.
- Mỗi sản phẩm mới có thông tin, thông số theo snapshot, ảnh đại diện/bản lớn, biến thể, giá tham khảo và tồn kho mẫu 8–32 cho từng biến thể. Giá là dữ liệu tham khảo tại thời điểm thu thập, không xác nhận giá bán hiện tại của nguồn. Tồn kho mẫu không phải tồn của nhà cung cấp.
- Chỉ thêm sản phẩm chưa có SKU/slug, kể cả đối chiếu sản phẩm đã soft-delete. Không cập nhật tên, giá, ảnh, trạng thái, biến thể hoặc tồn kho của sản phẩm cũ. Không khôi phục danh mục/sản phẩm đã xóa; không bật lại thương hiệu/danh mục đã tắt.
- Có bút toán nhập kho mẫu cho biến thể mới; chạy lại không nhân đôi sản phẩm, ảnh, biến thể hoặc bút toán. Không tạo tài khoản, đơn hàng, đánh giá giả hay phát sinh thanh toán/email.

## Kết quả local ngày 30/12/2026

Đã nạp vào database Docker local `badminton_tv1_preview`: thêm **165 sản phẩm**, tổng từ **11 lên 176**, **457 biến thể**, **28 thương hiệu**.

| Danh mục | Số sản phẩm |
| --- | ---: |
| Vợt cầu lông | 63 |
| Giày cầu lông | 28 |
| Áo quần thể thao | 25 |
| Balo/Túi vợt | 16 |
| Quả cầu lông | 25 |
| Phụ kiện | 19 |

Trước khi nạp đã sao lưu các bảng liên quan vào thư mục `backups/catalog-expansion-20261230` (không đưa bản sao lưu lên Git). Giao dịch import đối chiếu lại toàn bộ bản ghi danh mục/kho có trước và số lượng tài khoản/đơn hàng/giỏ hàng; xác nhận không thay đổi.

## Kiểm tra

- Kiểm thử PostgreSQL riêng: `ExpandedCatalogSeederTest`, đạt 19 assertions, xác nhận tính lặp an toàn, giữ giá/tồn kho/ảnh cũ và soft-delete, khớp bút toán kho mới.
- Đã gọi API cả 6 bộ lọc danh mục và phân trang trang 2; trả đúng tổng số và 12 sản phẩm mỗi trang.
- Kiểm tra Chrome: 13/13 đạt, gồm ảnh thật của đủ 6 danh mục ở 390/1440 px và ảnh đúng model ở trang chi tiết; không tràn ngang, không lỗi JavaScript hoặc HTTP 5xx.
- Không nạp dữ liệu lên Neon/Render trong lượt này. Thành viên khác hoặc môi trường deploy cần chạy lệnh nạp vào đúng database của họ; push source không tự thay đổi database từ xa.
