# M04 — Bằng chứng kiểm thử (21/12/2026)

## Lệnh và kết quả

| Kiểm tra | Kết quả |
|---|---|
| `php artisan test app/Modules/CartCheckout` (SQLite) | 29 test đạt |
| Toàn bộ test trong `app/Modules` trên PostgreSQL 16 | 33 test, 252 assertion đạt |
| `node --test src/modules/cart-checkout/tests/cartLogic.test.mjs` | 7 test đạt |
| `npm run build` | Đạt |
| Trình duyệt Chromium với API thật + PostgreSQL, và bản dữ liệu mẫu | 27 bước đạt, không có lỗi JavaScript |

`backend/tests/Feature/ModuleArchitectureTest.php` ghi cứng 39 route nên báo đỏ sau khi M04 thêm 2 route (`GET /checkout`, `DELETE /cart`). Đây là file dùng chung, cần cập nhật số route ở PR tích hợp.

## Rà lại sau khi hoàn thành M06, M13

Hai lỗi tìm thấy và đã sửa:

- Gọi `CheckoutService::release()` nhiều lần cho một đơn thì tồn hoàn một lần nhưng lượt dùng mã bị trả nhiều lần. Có test tái hiện.
- Đổi số lượng rồi rời trang giỏ ngay thì thay đổi bị mất. Đã kiểm tra lại trên trình duyệt.

Chạy lại sau khi sửa, dùng SQLite: 76 test trong `app/Modules` và 27 test FE đạt; 27 kiểm tra trên trình duyệt với API thật, đủ 4 actor, đều đạt. Đã chạy lại trên PostgreSQL 17 (database test riêng): M04 29 test, M06 23 test, M13 19 test đều đạt.

## Bổ sung: mã một lần, chuyển khoản, món cuối cùng

SQLite và PostgreSQL 17: M04 33 test, M06 25 test, M13 19 test đạt. FE 28 test và build đạt.

| Tình huống (API thật, PostgreSQL) | Kết quả |
|---|---|
| 2 khách đặt cùng lúc món còn 1, thử 3 lượt | Mỗi lượt 1 đơn, 1 người bị từ chối, tồn = 0 |
| Dùng lại mã đã dùng, khách cũ dùng mã khách mới | Bị từ chối, nêu lý do; hủy đơn thì dùng lại được |
| Chuyển khoản trên trình duyệt | Khách thấy thông tin chuyển, Admin xác nhận nhận tiền rồi mới xác nhận được đơn |
| Xác nhận nhận tiền theo actor | Vãng lai 401, khách và nhân viên khác 403, nhân viên phụ trách và Admin được |
| Quá 24 giờ chưa chuyển | Tự hủy, hoàn tồn một lần |

Nhánh hiện có 48 route (thêm `POST /admin/orders/{id}/transfer`).

## Đối chiếu bộ test case CART-001 → CART-158 (22/12/2026)

Bảng từng case và bằng chứng: [TEST-CASES.md](TEST-CASES.md). Thêm 14 test Backend (`CartTestCasesTest.php`) và 1 test FE; `app/Modules` trên SQLite 96 test, 905 assertion đạt, FE 9 test đạt. Chưa chạy lại trên PostgreSQL.

## Theo actor

| Actor | Đã kiểm tra |
|---|---|
| Khách vãng lai | Thêm, sửa, xóa, hoàn tác, xóa tất cả; giỏ khách khác không xem/sửa được; token tự chế bị thay; vào đặt hàng bị chuyển sang đăng nhập (API 401) |
| Khách hàng | Gộp giỏ đúng một lần; đặt hàng, mã giảm giá, địa chỉ đã lưu; không xem/hủy được đơn hoặc dùng được địa chỉ của người khác; tài khoản bị khóa bị chặn dù còn token |
| Nhân viên | Không dùng được giỏ và đặt hàng (403); không lấy mất giỏ tạm; thấy đơn mới trong danh sách quản trị |
| Admin | Như nhân viên; thấy đơn mới trong danh sách quản trị |

## Tình huống lỗi

- Sửa giá, tổng tiền, trạng thái thanh toán trong request: không có tác dụng.
- Giá đổi khi khách đang ở trang đặt hàng: dừng lại, hiện tổng mới, chưa tạo đơn.
- Hết hàng khi khách đang ở trang đặt hàng: chặn, không trừ kho, không tốn lượt mã.
- Mã không tồn tại, tạm dừng, chưa đến ngày, hết hạn, hết lượt, chưa đủ đơn tối thiểu: nêu đúng lý do.

## Đồng thời (API thật, PostgreSQL)

| Tình huống | Kết quả |
|---|---|
| 12 khách cùng đặt, còn 5 sản phẩm | 5 đơn, 7 lượt bị từ chối, tồn = 0 |
| Gửi 8 lần cùng một lượt đặt | 1 đơn, tồn giảm 1 |
| Gửi 8 lần yêu cầu hủy cùng đơn | 1 lần thành công, hoàn tồn 1 lần |
| 8 request thêm hàng đầu tiên cùng lúc | 1 giỏ, đủ 8 sản phẩm |

## Giao diện

Không tràn ngang ở 320, 360, 390, 768, 1024, 1280, 1920px.

![Giỏ hàng](cart.jpg)
![Đặt hàng](checkout.jpg)
![Giỏ hàng trên điện thoại](cart-mobile.jpg)

## Chưa kiểm tra được

Thanh toán Stripe (M05) và email xác nhận (M11) chưa có Backend nên chưa thử trọn luồng.
