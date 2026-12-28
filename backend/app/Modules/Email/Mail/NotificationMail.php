<?php

namespace App\Modules\Email\Mail;

use Illuminate\Mail\Mailable;

class NotificationMail extends Mailable
{
    public function __construct(public string $kind, public array $details) {}

    public function build()
    {
        return $this->subject(match ($this->kind) {
            'welcome' => 'Chào mừng bạn đến Badminton Shop',
            'order_status' => 'Cập nhật trạng thái đơn hàng - Badminton Shop',
            'order' => 'Xác nhận đơn hàng - Badminton Shop',
            'payment' => 'Xác nhận thanh toán - Badminton Shop',
            'reminder' => 'Nhắc lịch thay cước - Badminton Shop',
            default => 'Kiểm tra email - Badminton Shop',
        })->view('email::notification', ['kind' => $this->kind, 'details' => $this->details]);
    }
}
