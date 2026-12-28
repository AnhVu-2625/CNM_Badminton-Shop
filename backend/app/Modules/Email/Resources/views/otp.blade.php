<!doctype html><html lang="vi"><body style="font-family:Arial;color:#102a43;max-width:560px;margin:auto;padding:24px">
<h1>Badminton Shop</h1><p>Xin chào {{ $name }},</p><p>{{ $purpose === 'registration' ? 'Mã xác minh email để tạo tài khoản của bạn:' : 'Mã đặt lại mật khẩu của bạn:' }}</p>
<p style="font-size:32px;letter-spacing:6px;color:#087e8b">{{ $otp }}</p>
<p>Mã có hiệu lực trong 60 giây và chỉ được sử dụng một lần. Không chia sẻ mã này.</p>
<p>Nếu bạn không yêu cầu, hãy bỏ qua email.</p></body></html>
