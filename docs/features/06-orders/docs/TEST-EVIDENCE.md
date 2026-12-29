# M06 — Bằng chứng kiểm thử (21/12/2026)

## Lệnh và kết quả

| Kiểm tra | Kết quả |
|---|---|
| `php artisan test app/Modules/Orders` | 23 test đạt |
| Toàn bộ test trong `app/Modules` trên PostgreSQL 16 | 56 test, 507 assertion đạt |
| `node --test src/modules/orders/tests/orderLogic.test.mjs` | 6 test đạt |
| `npm run build` | Đạt |
| Trình duyệt Chromium với API thật + PostgreSQL, và bản dữ liệu mẫu | 21 bước đạt, không có lỗi JavaScript |

`backend/tests/Feature/ModuleArchitectureTest.php` ghi cứng 39 route nên vẫn báo đỏ: nhánh này có 44 route sau khi M04 thêm 2 và M06 thêm 3. Đây là file dùng chung, cần cập nhật ở PR tích hợp.

## Theo actor

| Actor | Đã kiểm tra |
|---|---|
| Khách vãng lai | API trả 401; mở trang đơn bị chuyển sang đăng nhập |
| Khách hàng | Theo dõi đơn, mã vận đơn, lịch sử; hủy ngay, gửi yêu cầu hủy, mua lại; không xem/hủy được đơn người khác; không vào được trang quản trị; không thấy tên nhân viên và ghi chú nội bộ |
| Nhân viên | Tự nhận đơn trống; xác nhận, giao hàng, hoàn thành; duyệt/từ chối hủy; không xem/sửa đơn của nhân viên khác; không phân công lại; không hủy đơn đang giao; mất quyền `manage_orders` thì bị chặn |
| Admin | Xem mọi đơn, phân công lại (nhân viên cũ mất quyền ngay), hủy đơn giao không thành công |

## Tình huống lỗi

- 9 kiểu nhảy cóc, lặp hoặc lùi trạng thái: đều bị chặn với cả nhân viên và Admin.
- Đơn Stripe chưa trả tiền không xác nhận được; đơn đã trả tiền khi hủy được đánh dấu cần hoàn tiền.
- Sửa tổng tiền sau thanh toán: bị chặn.
- Nhân viên đang mở trang cũ khi khách vừa gửi yêu cầu hủy: thao tác bị chặn, trang tự cập nhật.
- Đơn đặt 01:30 sáng giờ Việt Nam nằm đúng ngày khi lọc.

## Đồng thời (API thật, PostgreSQL)

| Tình huống | Kết quả |
|---|---|
| Khách hủy cùng lúc nhân viên xác nhận, 6 lượt | Mỗi lượt chỉ một bên thắng, tồn kho luôn khớp trạng thái |
| Hai nhân viên nhận cùng một đơn | Một người được, một người bị từ chối |
| Admin bấm hủy 8 lần | 1 lần thành công, hoàn tồn 1 lần |

## Giao diện

Không tràn ngang ở 320, 390, 768, 1024, 1920px.

![Chi tiết đơn của khách](customer-order.jpg)
![Danh sách đơn quản trị](admin-orders.jpg)
![Yêu cầu hủy](cancel-request.jpg)

## Chưa kiểm tra được

Thanh toán và hoàn tiền Stripe thật (M05), email cập nhật đơn (M11), đơn có căng cước (M14) chưa có Backend nên chưa thử trọn luồng.
