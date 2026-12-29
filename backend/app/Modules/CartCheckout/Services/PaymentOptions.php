<?php

namespace App\Modules\CartCheckout\Services;

use Illuminate\Support\Facades\Route;

/** Cash on delivery, bank transfer and card (through Stripe, owned by M05). */
class PaymentOptions
{
    /** Route name M05 gives its "create Stripe session" endpoint; Stripe is offered once it exists. */
    public const STRIPE_ROUTE = 'payments.stripe.session';

    public function __construct(private BankTransfer $transfer) {}

    public function all(): array
    {
        $transfer = $this->transfer->available();
        $stripe = Route::has(self::STRIPE_ROUTE) && filled(config('services.stripe.secret'));

        return [
            ['id' => 'cod', 'available' => true, 'reason' => null],
            ['id' => 'bank_transfer', 'available' => $transfer, 'reason' => $transfer ? null : 'Shop chưa cập nhật tài khoản nhận chuyển khoản.'],
            ['id' => 'stripe', 'available' => $stripe, 'reason' => $stripe ? null : 'Thanh toán thẻ đang được hoàn thiện.'],
        ];
    }

    public function accepts(string $method): bool
    {
        return collect($this->all())->contains(fn ($option) => $option['id'] === $method && $option['available']);
    }
}
