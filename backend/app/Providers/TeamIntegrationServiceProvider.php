<?php

namespace App\Providers;

use App\Modules\BadmintonUtilities\Models\StringReminder;
use App\Modules\CartCheckout\Events\OrderPlaced;
use App\Modules\Email\Services\EmailService;
use App\Modules\Orders\Events\OrderStatusChanged;
use App\Modules\Orders\Models\Order;
use App\Modules\Payments\Models\Payment;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\ServiceProvider;

/** Wiring between member-owned modules; M01/M10/M11 remain unchanged. */
class TeamIntegrationServiceProvider extends ServiceProvider
{
    public function boot(): void
    {
        Event::listen(OrderPlaced::class, function (OrderPlaced $event): void {
            if (filled($event->order->customer_email)) {
                app(EmailService::class)->orderConfirmed($event->order);
            }
        });

        Event::listen(OrderStatusChanged::class, function (OrderStatusChanged $event): void {
            $historyId = $event->order->histories()->where('from_status', $event->from)
                ->where('to_status', $event->to)->max('id');
            if ($historyId && filled($event->order->customer_email)) {
                app(EmailService::class)->orderStatusChanged($event->order, $event->from, 'history:'.$historyId);
            }
        });

        Payment::saved(function (Payment $payment): void {
            if (filled($payment->order?->customer_email) && $payment->status === 'paid' && $payment->paid_at && ($payment->wasRecentlyCreated || $payment->wasChanged(['status', 'paid_at']))) {
                app(EmailService::class)->paymentReceived($payment);
            }
        });

        Order::updated(function (Order $order): void {
            if (! $order->wasChanged('status')) {
                return;
            }
            if ($order->status === 'completed') {
                $reminder = StringReminder::where('order_id', $order->id)->first();
                if ($reminder && ! $reminder->completed_at) {
                    $reminder->completed_at = $order->completed_at ?? now();
                    $reminder->reschedule();
                }
                if ($order->payment_method === 'cod' && ! $order->payments()->where('status', 'paid')->exists()) {
                    Payment::create(['order_id' => $order->id, 'provider' => 'cod', 'amount' => $order->total,
                        'currency' => 'vnd', 'status' => 'paid', 'paid_at' => now()]);
                }
            } elseif (in_array($order->status, ['cancelled', 'returned'], true)) {
                StringReminder::where('order_id', $order->id)->update(['enabled' => false, 'due_at' => null]);
            }
        });
    }
}
