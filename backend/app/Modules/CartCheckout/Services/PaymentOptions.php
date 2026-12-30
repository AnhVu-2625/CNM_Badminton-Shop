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
        $stripe = Route::has(self::STRIPE_ROUTE) && filled(config('services.stripe.secret'));

        return [
            $this->option('cod', true),
            $this->option('bank_transfer', $this->transfer->available(), 'Shop chưa cập nhật tài khoản nhận chuyển khoản.'),
            $this->option('stripe', $stripe, 'Thanh toán thẻ đang được hoàn thiện.'),
        ];
    }

    private function option(string $id, bool $available, ?string $whyNot = null): array
    {
        return ['id' => $id, 'available' => $available, 'reason' => $available ? null : $whyNot];
    }

    public function accepts(string $method): bool
    {
        return collect($this->all())->contains(fn ($option) => $option['id'] === $method && $option['available']);
    }
}
