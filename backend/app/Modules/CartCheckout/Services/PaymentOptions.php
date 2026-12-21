<?php

namespace App\Modules\CartCheckout\Services;

use Illuminate\Support\Facades\Route;

/** Payment methods named in the specification (C. Module 5): COD and Stripe. */
class PaymentOptions
{
    /** Route name M05 gives its "create Stripe session" endpoint; Stripe is offered once it exists. */
    public const STRIPE_ROUTE = 'payments.stripe.session';

    public function all(): array
    {
        $stripe = Route::has(self::STRIPE_ROUTE) && filled(config('services.stripe.secret'));

        return [
            ['id' => 'cod', 'available' => true, 'reason' => null],
            ['id' => 'stripe', 'available' => $stripe, 'reason' => $stripe ? null : 'Thanh toán thẻ đang được hoàn thiện.'],
        ];
    }

    public function accepts(string $method): bool
    {
        return collect($this->all())->contains(fn ($option) => $option['id'] === $method && $option['available']);
    }
}
