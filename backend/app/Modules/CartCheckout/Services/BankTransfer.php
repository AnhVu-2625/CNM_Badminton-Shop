<?php

namespace App\Modules\CartCheckout\Services;

use App\Modules\Orders\Models\Order;

/** Where and until when a customer can pay an order by bank transfer. */
class BankTransfer
{
    public function available(): bool
    {
        return collect($this->account())->every(fn ($value) => filled($value));
    }

    /** What the customer needs to pay this order, or null when there is nothing to transfer. */
    public function instructions(Order $order): ?array
    {
        if ($order->payment_method !== 'bank_transfer' || ! $order->isAwaitingPayment() || ! $this->available()) {
            return null;
        }

        return [
            ...$this->account(),
            'amount' => (int) round((float) $order->total),
            'content' => $order->code,
            'pay_before' => ($order->placed_at ?? $order->created_at)->copy()->addHours(Order::TRANSFER_HOURS),
        ];
    }

    private function account(): array
    {
        return config('bank_transfer') ?? require __DIR__.'/../Config/bank_transfer.php';
    }
}
