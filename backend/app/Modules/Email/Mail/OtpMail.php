<?php

namespace App\Modules\Email\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Queue\SerializesModels;

class OtpMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public string $otp, public string $name = 'bạn') {}

    public function build()
    {
        return $this->subject('Mã OTP đặt lại mật khẩu - Badminton Shop')
            ->html("<div style='font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #e5e7eb;border-radius:12px'>"
                ."<h2 style='color:#102A43;margin:0 0 8px'>Badminton Shop</h2>"
                ."<p>Xin chào {$this->name},</p>"
                .'<p>Mã OTP để đặt lại mật khẩu của bạn là:</p>'
                ."<div style='font-size:32px;font-weight:700;letter-spacing:6px;color:#087E8B;padding:12px 0'>{$this->otp}</div>"
                .'<p>Mã có hiệu lực trong <b>10 phút</b>. Vui lòng không chia sẻ mã này.</p>'
                ."<p style='color:#64748b;font-size:12px'>Nếu bạn không yêu cầu, hãy bỏ qua email này.</p>"
                .'</div>');
    }
}
