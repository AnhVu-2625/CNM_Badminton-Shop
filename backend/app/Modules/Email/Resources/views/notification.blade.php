<!doctype html><html lang="vi"><body style="font-family:Arial;color:#102a43;max-width:560px;margin:auto;padding:24px">
<h1>Badminton Shop</h1><p>Xin chào {{ $details['name'] ?? 'bạn' }},</p>
@if($kind === 'welcome')<p>Tài khoản của bạn đã được tạo và xác minh email thành công. Chào mừng bạn đến với cộng đồng yêu cầu lông!</p><p>Bạn có thể đăng nhập để quản lý hồ sơ, địa chỉ giao hàng và bắt đầu mua sắm.</p>
@elseif($kind === 'order_status')<p>Đơn hàng <strong>{{ $details['code'] }}</strong> vừa được cập nhật.</p><p>Trạng thái trước: {{ $details['previous_status'] }}<br>Trạng thái mới: <strong>{{ $details['status'] }}</strong></p><p>Đăng nhập website để xem chi tiết đơn hàng của bạn.</p>
@elseif($kind === 'order')<p>Đã tiếp nhận đơn hàng <strong>{{ $details['code'] }}</strong>.</p>
@elseif($kind === 'payment')<p>Đã ghi nhận thanh toán cho đơn <strong>{{ $details['code'] }}</strong>.</p>
@elseif($kind === 'reminder')<p>Đã đến lịch kiểm tra hoặc thay cước vào ngày <strong>{{ $details['due_date'] }}</strong>. Bạn có thể điều chỉnh lịch nhắc trong tài khoản.</p>
@else<p>Email kiểm tra kết nối gửi thư thành công.</p>@endif
@if(isset($details['total']))<p>Số tiền: {{ number_format((float) $details['total'], 0, ',', '.') }} {{ $details['currency'] ?? 'VND' }}</p>@endif
<p>Cảm ơn bạn đã lựa chọn Badminton Shop.</p></body></html>
