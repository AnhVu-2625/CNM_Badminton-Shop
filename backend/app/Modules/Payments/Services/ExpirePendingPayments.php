<?php

namespace App\Modules\Payments\Services;

use App\Modules\Inventory\Services\InventoryService;
use App\Modules\Orders\Events\OrderStatusChanged;
use App\Modules\Orders\Models\Order;
use App\Modules\Payments\Models\Payment;
use App\Modules\Payments\Models\PaymentEvent;
use App\Modules\Promotions\Services\CouponCalculator;
use Illuminate\Support\Facades\DB;

/** Reclaims stock even when a buyer never opened a Stripe session. */
class ExpirePendingPayments
{
    public const MINUTES = 30;

    public function __construct(private InventoryService $inventory, private CouponCalculator $coupons) {}

    public function run(): int
    {
        $count = 0;
        Order::where('payment_method', 'stripe')->where('status', 'pending')->where('payment_status', 'pending')
            ->where('placed_at', '<=', now()->subMinutes(self::MINUTES))->orderBy('id')->limit(100)->pluck('id')
            ->each(function ($id) use (&$count) {
                $count += (int) $this->expire((int) $id);
            });

        return $count;
    }

    public function expire(int $id): bool
    {
        return DB::transaction(function () use ($id) {
            $order = Order::whereKey($id)->lockForUpdate()->first();
            if (! $order || $order->payment_method !== 'stripe' || $order->status !== 'pending' || $order->payment_status !== 'pending') {
                return false;
            }
            $payment = Payment::where('order_id', $id)->where('provider', 'stripe')->latest('id')->lockForUpdate()->first();
            $deadline = $payment?->expires_at ?? ($order->placed_at ?? $order->created_at)->copy()->addMinutes(self::MINUTES);
            if ($deadline->isFuture() || ($payment && $payment->status !== 'pending')) {
                return false;
            }
            $note = 'Đơn chưa thanh toán đã hết thời gian giữ hàng.';
            $this->inventory->releaseForOrder($order, null, $note);
            $this->coupons->releaseForOrder($order);
            $payment?->update(['status' => 'cancelled']);
            $order->update(['status' => 'cancelled', 'payment_status' => 'failed', 'cancelled_at' => now(), 'cancel_reason' => $note]);
            $order->histories()->create(['action' => 'cancelled', 'from_status' => 'pending', 'to_status' => 'cancelled', 'note' => $note]);
            PaymentEvent::create(['payment_id' => $payment?->id, 'order_id' => $order->id, 'provider' => 'stripe',
                'event_type' => 'checkout.local_expired', 'status' => 'processed', 'note' => $note, 'created_at' => now()]);
            DB::afterCommit(fn () => rescue(fn () => OrderStatusChanged::dispatch($order, 'pending', 'cancelled')));

            return true;
        }, 3);
    }
}
