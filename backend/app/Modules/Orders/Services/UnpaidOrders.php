<?php

namespace App\Modules\Orders\Services;

use App\Modules\Orders\Models\Order;
use App\Modules\Payments\Services\ExpirePendingPayments;
use Illuminate\Support\Facades\Cache;

/**
 * Cancels bank transfers nobody paid in time, so an abandoned order cannot hold the last item forever.
 * The deployment has no scheduler, so shopping and order pages call this; it does work at most once a minute.
 */
class UnpaidOrders
{
    public function __construct(private OrderWorkflow $workflow) {}

    public function expire(): void
    {
        // Housekeeping must never break the page that triggered it.
        rescue(function () {
            if (! Cache::add('orders:expire-unpaid', true, 60)) {
                return;
            }
            app(ExpirePendingPayments::class)->run();

            Order::where('status', 'pending')->where('payment_method', 'bank_transfer')->where('payment_status', 'pending')
                ->where('placed_at', '<=', now()->subHours(Order::TRANSFER_HOURS))->orderBy('id')->limit(50)->pluck('id')
                ->each(fn (int $id) => $this->workflow->expire($id));
        });
    }

    /** An order opened on its own must never show payment instructions that are no longer valid. */
    public function refresh(Order $order): Order
    {
        if (! $order->paymentDeadline()?->isPast()) {
            return $order;
        }

        return rescue(fn () => $this->workflow->expire($order->id)) ?? $order;
    }
}
