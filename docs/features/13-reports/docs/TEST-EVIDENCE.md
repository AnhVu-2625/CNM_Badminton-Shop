# M13 — Bằng chứng kiểm thử (21/12/2026)

## Lệnh và kết quả

| Kiểm tra | Kết quả |
|---|---|
| `php artisan test app/Modules/Reports` | 19 test, 145 assertion đạt trên SQLite và PostgreSQL 17 |
| Toàn bộ test trong `app/Modules` | 75 test, 652 assertion đạt trên SQLite và PostgreSQL 17 |
| `node --test src/modules/reports/tests/reportLogic.test.mjs` | 8 test đạt |
| `npm run build` | Đạt |
| Trình duyệt với API thật + PostgreSQL 17 | Đủ 4 actor, không có lỗi JavaScript ở trang M13 |

`backend/tests/Feature/ModuleArchitectureTest.php` ghi cứng 39 route nên vẫn báo đỏ: nhánh này có 47 route (M04 thêm 2, M06 thêm 3, M13 thêm 3). Đây là file dùng chung, cần cập nhật ở PR tích hợp.

## Theo actor

| Actor | Đã kiểm tra |
|---|---|
| Khách vãng lai | API trả 401; mở `/admin/reports` bị chuyển sang đăng nhập |
| Khách hàng | API tổng quan, báo cáo, xuất CSV trả 403; mở `/admin` và `/admin/reports` bị đưa về trang chủ; vẫn xem được đơn của mình |
| Nhân viên | Thấy đơn mới, đơn của mình, yêu cầu hủy, hàng sắp hết, kết quả duyệt của mình; không thấy doanh thu; báo cáo và CSV trả 403; mở `/admin/reports` bị đưa về Tổng quan; mất quyền nào thì phần đó biến mất |
| Admin | Tổng quan, lọc kỳ, biểu đồ, bán chạy, tồn kho, xuất đủ 4 loại CSV; bị khóa thì trả 403 dù còn token |

## Đối soát

Dữ liệu thử gồm 71 đơn đủ trạng thái, kỳ 22/11–21/12/2026:

| Nguồn | Số đơn | Doanh thu |
|---|---|---|
| Truy vấn trực tiếp bảng `orders` | 47 | 163.520.000₫ |
| API và trang báo cáo | 47 | 163.520.000₫ |
| Tổng các cột trong biểu đồ | | 163.520.000₫ |
| Cộng cột trong file CSV | 47 | 163.520.000₫ |

Tiền hàng 167.190.000 − giảm giá 3.700.000 + phí giao 30.000 = 163.520.000₫.

## Tình huống khác

- Đơn hủy, trả hàng, hoàn tiền, hoàn một phần, chưa thanh toán, đang giao, đã xóa: không vào doanh thu.
- Hoàn thành lúc 23:59:59 và 00:00:00 giờ Việt Nam: vào đúng hai ngày khác nhau, kể cả qua tháng.
- Kỳ không có đơn: số 0 và thông báo rỗng, CSV chỉ có dòng tiêu đề.
- Ngày sai định dạng, ngược, quá 366 ngày: API trả 422, trang báo lỗi.
- Tên khách chứa công thức Excel: thành chữ thường trong CSV.
- Một đơn thật đi từ giỏ hàng đến hoàn thành: số liệu của Admin và nhân viên đổi theo từng bước.

## Dữ liệu lớn

100.000 đơn trên PostgreSQL 17: báo cáo cả năm 0,27 giây, Tổng quan 0,05 giây, CSV 87.544 dòng khoảng 9 giây và dùng thêm khoảng 2 MB bộ nhớ.

## Giao diện

Không tràn ngang ở 320, 390, 768px (báo cáo) và 320, 1920px (Tổng quan).

![Tổng quan Admin](admin-dashboard.jpg)
![Báo cáo](admin-report.jpg)
![Tổng quan nhân viên](staff-dashboard.jpg)
![Báo cáo trên điện thoại](report-mobile.jpg)

## Chưa kiểm tra được

- Hoàn tiền Stripe thật và hoàn một phần (chờ M05).
- Bản dữ liệu mẫu giữ nguyên giao diện báo cáo cũ, chỉ mở lại bằng Admin để kiểm tra vẫn chạy.
