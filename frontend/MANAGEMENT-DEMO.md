# Website với tài khoản và dữ liệu mẫu

Chạy `npm run dev:demo`, mở http://127.0.0.1:5173/login và đăng nhập:

- Admin: `admin` hoặc `admin@badminton.local` → `/admin`.
- Nhân viên: `staff` hoặc `staff@badminton.local` → `/employee`.
- Khách hàng: `customer` hoặc `customer@badminton.local` → `/`.
- Mật khẩu chung cho ba tài khoản mẫu: `Password@123`.

Trang quản trị yêu cầu phiên đăng nhập còn hạn và đúng vai trò. Đường dẫn cũ `/demo/admin` và `/demo/employee` chuyển sang đường dẫn mới, không bỏ qua đăng nhập. Có nút Đăng xuất tại header và thanh bên quản trị; cửa hàng có nút Đăng xuất cạnh tài khoản. Phiên mẫu hết hạn sau 8 giờ, được kiểm tra trạng thái khóa tài khoản, và đồng bộ khi đổi tab. Không dùng hoặc ghi đè token đăng nhập Backend thật.

Dữ liệu quản trị lưu tại `badminton-management-demo-v1`; phiên mẫu tại `badminton-demo-session-v1`; tài khoản đăng ký thêm tại `badminton-demo-accounts-v1`. Đây là mô phỏng phía trình duyệt, không thay thế xác thực và phân quyền của Backend. Tài khoản mới chỉ được cấp vai trò Khách hàng; mật khẩu đăng ký được lưu dạng SHA-256 cho mô phỏng, không dùng thiết kế này làm hệ thống xác thực production.

## Thao tác có thể thử

- Admin: dashboard doanh thu, thêm/sửa/ngừng bán sản phẩm, duyệt/từ chối yêu cầu nhân viên, xem đơn và cập nhật trạng thái, nhập/điều chỉnh kho, khóa/mở tài khoản mẫu, bật/tắt mã giảm giá, lọc báo cáo và tải CSV.
- Nhân viên: dashboard công việc, tra cứu sản phẩm và gửi đề xuất thêm/sửa/ngừng bán, xem/rút yêu cầu đang chờ, xử lý đơn được phân công, xem và nhập kho, tra cứu khách hàng và khuyến mãi.
- Sản phẩm mới có tồn bằng 0; nhập hàng ở mục Kho hàng. Phê duyệt đề xuất cập nhật tên/giá hoặc ngừng bán theo yêu cầu. Thay đổi tồn đi qua giao dịch kho và có nhật ký.
- Nhân viên không có menu báo cáo hoặc quản lý tài khoản; nhập trực tiếp đường dẫn báo cáo của vai trò nhân viên hiển thị từ chối truy cập trong demo.
- Đơn có căng cước không được hủy sau khi xác nhận. Các bước chuyển đơn được giới hạn theo trạng thái hiện tại.
- Nút **Đặt lại demo** trên dashboard khôi phục dữ liệu của cả hai vai trò, không xóa giỏ hàng khách vãng lai.
- Khách vãng lai có giỏ riêng; khi khách hàng đăng nhập, giỏ được gộp vào giỏ tài khoản. Giỏ các tài khoản dùng khóa riêng. Khách phải đăng nhập để đặt hàng.
- Khách hàng có thể đặt đơn COD mẫu, áp dụng mã giảm giá, xem đơn của mình; đơn xuất hiện ở trang Admin và Nhân viên phụ trách. Tạo đơn kiểm tra lại giá/tồn, trừ kho và xóa giỏ; Admin hủy đơn hợp lệ sẽ hoàn kho một lần.
- Giá, trạng thái bán và tồn kho mẫu được dùng chung giữa cửa hàng và quản trị sau khi tải lại trang.

## Phạm vi

Toàn bộ tài khoản/phiên và dữ liệu mẫu chỉ hoạt động trong chế độ `demo`. Bản production tiếp tục dùng API Laravel. Chưa có thanh toán Stripe thật, hoàn tiền, gửi email, OAuth hoặc đồng bộ MySQL trong chế độ mẫu. Stripe được vô hiệu hóa ở bước đặt hàng mẫu và không thu tiền. Dữ liệu chia sẻ trong cùng trình duyệt; tải lại trang để nhận thay đổi từ tab khác. Khoảng ngày báo cáo là kỳ mẫu tháng 12/2026. Các chức năng khác trong đặc tả cần tiếp tục triển khai khi nối Backend thật.
