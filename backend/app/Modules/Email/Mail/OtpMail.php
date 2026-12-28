<?php

namespace App\Modules\Email\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Queue\SerializesModels;

class OtpMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public string $otp, public string $name = 'bạn', public string $purpose = 'password_reset') {}

    public function build()
    {
        return $this->subject($this->purpose === 'registration' ? 'Mã xác minh đăng ký - Badminton Shop' : 'Mã OTP đặt lại mật khẩu - Badminton Shop')->view('email::otp');
    }
}
