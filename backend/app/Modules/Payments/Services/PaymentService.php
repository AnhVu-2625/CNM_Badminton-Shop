<?php

namespace App\Modules\Payments\Services;

use App\Modules\Authentication\Models\User;
use App\Modules\Inventory\Services\InventoryService;
use App\Modules\Orders\Models\Order;
use App\Modules\Payments\Models\Payment;
use App\Modules\Payments\Models\PaymentEvent;
use App\Modules\Promotions\Services\CouponCalculator;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class PaymentService
{
    private const ZERO_DECIMAL_CURRENCIES = [
        'bif', 'clp', 'djf', 'gnf', 'jpy', 'kmf', 'krw', 'mga',
        'pyg', 'rwf', 'ugx', 'vnd', 'vuv', 'xaf', 'xof', 'xpf',
    ];

    public function __construct(
        private readonly InventoryService $inventoryService,
        private readonly CouponCalculator $couponCalculator,
    ) {}

    public function gateway(): StripeGatewayInterface
    {
        return app()->bound(StripeGatewayInterface::class)
            ? app(StripeGatewayInterface::class)
            : new StripeGateway;
    }

    public function createStripeCheckoutSession(Order $order, User $actor): array
    {
        if ((int) $order->user_id !== (int) $actor->id) {
            abort(403, 'Bạn không có quyền thanh toán đơn hàng này.');
        }

        if ($order->payment_method !== 'stripe') {
            throw ValidationException::withMessages([
                'payment_method' => ['Đơn hàng này không sử dụng phương thức thanh toán Stripe.'],
            ]);
        }

        if ($order->status === 'cancelled' || $order->payment_status === 'paid' || $order->payment_status === 'refunded') {
            throw ValidationException::withMessages([
                'order' => ['Đơn hàng không ở trạng thái có thể khởi tạo thanh toán Stripe.'],
            ]);
        }

        if ((float) $order->total <= 0) {
            throw ValidationException::withMessages([
                'total' => ['Tổng tiền đơn hàng phải lớn hơn 0 để thanh toán qua Stripe.'],
            ]);
        }

        $currency = strtolower((string) env('STRIPE_CURRENCY', 'vnd'));
        $frontendUrl = rtrim((string) env('FRONTEND_URL', 'http://localhost:5173'), '/');
        $minorAmount = $this->toStripeMinorUnits((float) $order->total, $currency);

        return DB::transaction(function () use ($order, $actor, $currency, $frontendUrl, $minorAmount) {
            $lockedOrder = Order::whereKey($order->id)->lockForUpdate()->firstOrFail();

            if (in_array($lockedOrder->status, ['cancelled', 'completed', 'returned'], true) || in_array($lockedOrder->payment_status, ['paid', 'refunded'], true)) {
                throw ValidationException::withMessages(['order' => ['Đơn hàng đã được thanh toán.']]);
            }

            $existing = Payment::where('order_id', $lockedOrder->id)->where('provider', 'stripe')->latest('id')->lockForUpdate()->first();
            if ($existing) {
                $url = $existing->payload['checkout_url'] ?? $existing->payload['url'] ?? null;
                if ($existing->status === 'pending' && $existing->expires_at?->isFuture() && filled($url)) {
                    return ['payment' => $existing, 'checkout_url' => $url, 'session_id' => $existing->provider_session_id];
                }
                throw ValidationException::withMessages(['order' => ['Phiên thanh toán đã hết hạn hoặc không còn khả dụng. Vui lòng tạo đơn mới.']]);
            }

            // Reserve inventory while waiting for Stripe webhook (idempotent)
            $this->inventoryService->reserveForOrder($lockedOrder, $actor->id);

            $session = $this->gateway()->createCheckoutSession([
                'mode' => 'payment',
                'payment_method_types' => ['card'],
                'line_items' => [[
                    'price_data' => [
                        'currency' => $currency,
                        'unit_amount' => $minorAmount,
                        'product_data' => [
                            'name' => "Thanh toán đơn hàng {$lockedOrder->code}",
                        ],
                    ],
                    'quantity' => 1,
                ]],
                'customer_email' => $lockedOrder->customer_email ?: $actor->email,
                'client_reference_id' => (string) $lockedOrder->id,
                'metadata' => [
                    'order_id' => (string) $lockedOrder->id,
                    'order_code' => $lockedOrder->code,
                ],
                'success_url' => "{$frontendUrl}/payment/result?order_id={$lockedOrder->id}&order_code={$lockedOrder->code}&redirect_status=success&session_id={CHECKOUT_SESSION_ID}",
                'cancel_url' => "{$frontendUrl}/payment/result?order_id={$lockedOrder->id}&order_code={$lockedOrder->code}&redirect_status=cancelled",
            ]);

            $expiresAt = ! empty($session['expires_at'])
                ? Carbon::createFromTimestamp((int) $session['expires_at'])
                : now()->addMinutes(30);

            $payment = Payment::create([
                'order_id' => $lockedOrder->id,
                'provider' => 'stripe',
                'provider_session_id' => $session['id'],
                'provider_payment_intent_id' => $session['payment_intent'] ?? null,
                'amount' => $lockedOrder->total,
                'currency' => strtoupper($currency),
                'status' => 'pending',
                'expires_at' => $expiresAt,
                'payload' => array_merge($session['raw'] ?? [], ['checkout_url' => $session['url']]),
            ]);

            $lockedOrder->update(['payment_status' => 'pending']);

            PaymentEvent::create([
                'payment_id' => $payment->id,
                'order_id' => $lockedOrder->id,
                'provider' => 'stripe',
                'event_type' => 'checkout.session.created',
                'status' => 'processed',
                'amount' => $lockedOrder->total,
                'currency' => strtoupper($currency),
                'actor_id' => $actor->id,
                'note' => "Khởi tạo phiên Stripe {$session['id']}",
                'payload' => ['session_id' => $session['id']],
                'created_at' => now(),
            ]);

            return [
                'payment' => $payment,
                'checkout_url' => $session['url'],
                'session_id' => $session['id'],
            ];
        });
    }

    public function handleStripeWebhook(string $rawPayload, string $signatureHeader): array
    {
        $secret = (string) config('services.stripe.webhook_secret');
        $event = $this->gateway()->verifyWebhook($rawPayload, $signatureHeader, $secret);

        $eventId = (string) ($event['id'] ?? '');
        $eventType = (string) ($event['type'] ?? '');
        $object = (array) ($event['data']['object'] ?? []);

        if ($eventId === '' || $eventType === '') {
            throw ValidationException::withMessages(['event' => ['Payload webhook Stripe không hợp lệ.']]);
        }

        return DB::transaction(function () use ($eventId, $eventType, $object, $event) {
            $alreadyProcessed = PaymentEvent::where('external_event_id', $eventId)
                ->lockForUpdate()
                ->exists();

            if ($alreadyProcessed) {
                return ['duplicate' => true, 'status' => 'ignored', 'event_type' => $eventType];
            }

            $payment = $this->resolvePaymentFromStripeObject($object);
            if (! $payment) {
                PaymentEvent::create([
                    'provider' => 'stripe',
                    'external_event_id' => $eventId,
                    'event_type' => $eventType,
                    'status' => 'ignored',
                    'note' => 'Không tìm thấy bản ghi thanh toán tương ứng.',
                    'payload' => $event,
                    'created_at' => now(),
                ]);

                return ['duplicate' => false, 'status' => 'ignored', 'event_type' => $eventType];
            }

            $order = Order::whereKey($payment->order_id)->lockForUpdate()->firstOrFail();

            if (in_array($eventType, ['checkout.session.completed', 'payment_intent.succeeded'], true)) {
                return $this->processStripeSuccess($payment, $order, $eventId, $eventType, $object, $event);
            }

            if (in_array($eventType, ['checkout.session.expired', 'payment_intent.payment_failed', 'checkout.session.async_payment_failed'], true)) {
                return $this->processStripeFailureOrExpiry($payment, $order, $eventId, $eventType, $object, $event);
            }

            PaymentEvent::create([
                'payment_id' => $payment->id,
                'order_id' => $order->id,
                'provider' => 'stripe',
                'external_event_id' => $eventId,
                'event_type' => $eventType,
                'status' => 'ignored',
                'note' => 'Sự kiện không thuộc phạm vi cập nhật trạng thái.',
                'payload' => $event,
                'created_at' => now(),
            ]);

            return ['duplicate' => false, 'status' => 'ignored', 'event_type' => $eventType];
        });
    }

    public function markCodCollected(Order $order, User $actor, ?string $note = null): Payment
    {
        return DB::transaction(function () use ($order, $actor, $note) {
            $lockedOrder = Order::whereKey($order->id)->lockForUpdate()->firstOrFail();

            if ($lockedOrder->payment_method !== 'cod') {
                throw ValidationException::withMessages([
                    'payment_method' => ['Chỉ đơn COD mới xác nhận thu tiền khi giao hàng.'],
                ]);
            }

            if ($lockedOrder->status === 'cancelled') {
                throw ValidationException::withMessages([
                    'status' => ['Không thể ghi nhận thu tiền cho đơn đã hủy.'],
                ]);
            }

            if ($lockedOrder->payment_status === 'paid') {
                throw ValidationException::withMessages([
                    'payment_status' => ['Đơn hàng COD này đã được ghi nhận thanh toán trước đó.'],
                ]);
            }

            $payment = Payment::where('order_id', $lockedOrder->id)
                ->where('provider', 'cod')
                ->lockForUpdate()
                ->first();

            if (! $payment) {
                $payment = Payment::create([
                    'order_id' => $lockedOrder->id,
                    'provider' => 'cod',
                    'amount' => $lockedOrder->total,
                    'currency' => 'VND',
                    'status' => 'paid',
                    'paid_at' => now(),
                    'payload' => ['collected_by' => $actor->id],
                ]);
            } else {
                $payment->update([
                    'status' => 'paid',
                    'paid_at' => now(),
                ]);
            }

            $lockedOrder->update(['payment_status' => 'paid']);

            PaymentEvent::create([
                'payment_id' => $payment->id,
                'order_id' => $lockedOrder->id,
                'provider' => 'cod',
                'event_type' => 'cod.collected',
                'status' => 'processed',
                'amount' => $lockedOrder->total,
                'currency' => 'VND',
                'actor_id' => $actor->id,
                'note' => $note ?: 'Ghi nhận đã thu tiền COD',
                'created_at' => now(),
            ]);

            $this->writeAudit($actor, 'payment.cod_collected', $payment->id, ['payment_status' => 'unpaid'], ['payment_status' => 'paid', 'note' => $note]);

            return $payment->fresh(['order', 'events']);
        });
    }

    public function refundStripePayment(Order $order, User $actor, string $reason, ?float $amount = null, bool $cancelOrder = false): Payment
    {
        return DB::transaction(function () use ($order, $actor, $reason, $amount, $cancelOrder) {
            $lockedOrder = Order::whereKey($order->id)->lockForUpdate()->firstOrFail();

            if ($lockedOrder->payment_method !== 'stripe') {
                throw ValidationException::withMessages([
                    'payment_method' => ['Chỉ hoàn tiền qua Stripe cho đơn thanh toán Stripe.'],
                ]);
            }

            $payment = Payment::where('order_id', $lockedOrder->id)
                ->where('provider', 'stripe')
                ->where('status', 'paid')
                ->lockForUpdate()
                ->first();

            if (! $payment) {
                throw ValidationException::withMessages([
                    'payment' => ['Không tìm thấy giao dịch Stripe đã thanh toán để hoàn tiền.'],
                ]);
            }

            if ($lockedOrder->status !== 'cancelled') {
                if (! $cancelOrder || in_array($lockedOrder->status, ['shipping', 'completed'], true)) {
                    throw ValidationException::withMessages([
                        'status' => ['Chỉ hoàn tiền cho đơn hàng đã hủy.'],
                    ]);
                }

                $lockedOrder->update([
                    'status' => 'cancelled',
                    'cancelled_at' => now(),
                ]);
            }

            $refundAmount = $amount !== null ? round($amount, 2) : (float) $payment->amount;
            if ($refundAmount <= 0 || $refundAmount > (float) $payment->amount) {
                throw ValidationException::withMessages([
                    'amount' => ['Số tiền hoàn không hợp lệ hoặc vượt quá số tiền đã thanh toán.'],
                ]);
            }

            $paymentIntentId = (string) $payment->provider_payment_intent_id;
            if ($paymentIntentId === '') {
                throw ValidationException::withMessages([
                    'provider_payment_intent_id' => ['Thiếu mã PaymentIntent của Stripe để hoàn tiền.'],
                ]);
            }

            $minorUnits = $this->toStripeMinorUnits($refundAmount, strtolower($payment->currency));
            $refund = $this->gateway()->refundPaymentIntent($paymentIntentId, $minorUnits);

            // Release stock & coupon idempotently when order is cancelled/refunded
            $this->inventoryService->releaseForOrder($lockedOrder, $actor->id, "Hoàn tiền đơn {$lockedOrder->code}: {$reason}");
            $this->couponCalculator->releaseForOrder($lockedOrder);

            $payment->update([
                'status' => 'refunded',
                'refunded_amount' => $refundAmount,
                'refunded_at' => now(),
                'refund_reason' => $reason,
                'provider_refund_id' => $refund['id'] ?? null,
            ]);

            $lockedOrder->update(['payment_status' => 'refunded']);

            PaymentEvent::create([
                'payment_id' => $payment->id,
                'order_id' => $lockedOrder->id,
                'provider' => 'stripe',
                'external_event_id' => isset($refund['id']) ? 'refund_'.$refund['id'] : null,
                'event_type' => 'payment.refunded',
                'status' => 'processed',
                'amount' => $refundAmount,
                'currency' => $payment->currency,
                'actor_id' => $actor->id,
                'note' => $reason,
                'payload' => $refund['raw'] ?? null,
                'created_at' => now(),
            ]);

            $this->writeAudit($actor, 'payment.refunded', $payment->id, ['status' => 'paid'], [
                'status' => 'refunded',
                'refunded_amount' => $refundAmount,
                'reason' => $reason,
                'refund_id' => $refund['id'] ?? null,
            ]);

            return $payment->fresh(['order', 'events']);
        });
    }

    public function toStripeMinorUnits(float $amount, string $currency): int
    {
        if (in_array(strtolower($currency), self::ZERO_DECIMAL_CURRENCIES, true)) {
            return (int) round($amount, 0);
        }

        return (int) round($amount * 100, 0);
    }

    public function fromStripeMinorUnits(int $minorUnits, string $currency): float
    {
        if (in_array(strtolower($currency), self::ZERO_DECIMAL_CURRENCIES, true)) {
            return (float) $minorUnits;
        }

        return round($minorUnits / 100, 2);
    }

    private function resolvePaymentFromStripeObject(array $object): ?Payment
    {
        $sessionId = $object['id'] ?? null;
        $paymentIntentId = $object['payment_intent'] ?? (($object['object'] ?? null) === 'payment_intent' ? ($object['id'] ?? null) : null);
        $orderId = $object['metadata']['order_id'] ?? null;

        if (is_string($sessionId) && str_starts_with($sessionId, 'cs_')) {
            $p = Payment::where('provider_session_id', $sessionId)->lockForUpdate()->first();
            if ($p) {
                return $p;
            }
        }

        if (is_string($paymentIntentId) && $paymentIntentId !== '') {
            $p = Payment::where('provider_payment_intent_id', $paymentIntentId)->lockForUpdate()->first();
            if ($p) {
                return $p;
            }
        }

        if ($orderId !== null) {
            return Payment::where('order_id', (int) $orderId)
                ->where('provider', 'stripe')
                ->latest('id')
                ->lockForUpdate()
                ->first();
        }

        return null;
    }

    private function processStripeSuccess(
        Payment $payment,
        Order $order,
        string $eventId,
        string $eventType,
        array $object,
        array $rawEvent
    ): array {
        if (in_array($payment->status, ['paid', 'refunded'], true)) {
            PaymentEvent::create([
                'payment_id' => $payment->id,
                'order_id' => $order->id,
                'provider' => 'stripe',
                'external_event_id' => $eventId,
                'event_type' => $eventType,
                'status' => 'ignored',
                'note' => 'Thanh toán đã ở trạng thái hoàn tất/hoàn tiền trước đó.',
                'payload' => $rawEvent,
                'created_at' => now(),
            ]);

            return ['duplicate' => false, 'status' => 'ignored', 'event_type' => $eventType];
        }

        $paidCurrency = strtolower((string) ($object['currency'] ?? $payment->currency));
        $paidMinor = $object['amount_total'] ?? $object['amount_received'] ?? $object['amount'] ?? null;

        if ($paidCurrency !== strtolower($payment->currency)) {
            PaymentEvent::create([
                'payment_id' => $payment->id,
                'order_id' => $order->id,
                'provider' => 'stripe',
                'external_event_id' => $eventId,
                'event_type' => $eventType,
                'status' => 'failed',
                'note' => "Sai đơn vị tiền tệ ({$paidCurrency} != {$payment->currency}).",
                'payload' => $rawEvent,
                'created_at' => now(),
            ]);

            return ['duplicate' => false, 'status' => 'failed', 'event_type' => $eventType];
        }

        if ($paidMinor !== null) {
            $expectedMinor = $this->toStripeMinorUnits((float) $payment->amount, $paidCurrency);
            if ((int) $paidMinor !== $expectedMinor) {
                PaymentEvent::create([
                    'payment_id' => $payment->id,
                    'order_id' => $order->id,
                    'provider' => 'stripe',
                    'external_event_id' => $eventId,
                    'event_type' => $eventType,
                    'status' => 'failed',
                    'note' => "Sai số tiền thanh toán ({$paidMinor} != {$expectedMinor}).",
                    'payload' => $rawEvent,
                    'created_at' => now(),
                ]);

                return ['duplicate' => false, 'status' => 'failed', 'event_type' => $eventType];
            }
        }

        $paymentIntentId = $object['payment_intent']
            ?? (($object['object'] ?? null) === 'payment_intent' ? ($object['id'] ?? null) : null)
            ?? $payment->provider_payment_intent_id;

        $payment->update([
            'status' => 'paid',
            'paid_at' => now(),
            'provider_payment_intent_id' => $paymentIntentId,
            'payload' => $object,
        ]);

        $orderUpdates = ['payment_status' => 'paid'];
        if ($order->status === 'pending') {
            $orderUpdates['status'] = 'confirmed';
            $orderUpdates['confirmed_at'] = now();
        }
        $order->update($orderUpdates);

        // Commit reserved stock (or deduct directly) idempotently
        if ($order->status !== 'cancelled') {
            $this->inventoryService->commitReservedForOrder($order, $order->user_id);
        }

        PaymentEvent::create([
            'payment_id' => $payment->id,
            'order_id' => $order->id,
            'provider' => 'stripe',
            'external_event_id' => $eventId,
            'event_type' => $eventType,
            'status' => 'processed',
            'amount' => $payment->amount,
            'currency' => $payment->currency,
            'note' => $order->status === 'cancelled' ? 'Đã nhận tiền cho đơn đã hủy; cần Admin hoàn tiền, không lấy lại tồn kho.' : 'Thanh toán Stripe thành công qua webhook.',
            'payload' => $rawEvent,
            'created_at' => now(),
        ]);

        return ['duplicate' => false, 'status' => 'processed', 'event_type' => $eventType];
    }

    private function processStripeFailureOrExpiry(
        Payment $payment,
        Order $order,
        string $eventId,
        string $eventType,
        array $object,
        array $rawEvent
    ): array {
        // A failure for an older session must not downgrade a successfully paid order.
        if (in_array($payment->status, ['paid', 'refunded'], true) || in_array($order->payment_status, ['paid', 'refunded'], true)) {
            PaymentEvent::create([
                'payment_id' => $payment->id,
                'order_id' => $order->id,
                'provider' => 'stripe',
                'external_event_id' => $eventId,
                'event_type' => $eventType,
                'status' => 'ignored',
                'note' => 'Bỏ qua sự kiện lỗi/hết hạn đến sau khi đã thanh toán.',
                'payload' => $rawEvent,
                'created_at' => now(),
            ]);

            return ['duplicate' => false, 'status' => 'ignored', 'event_type' => $eventType];
        }

        $nextPaymentStatus = $eventType === 'checkout.session.expired' ? 'cancelled' : 'failed';
        $payment->update([
            'status' => $nextPaymentStatus,
            'payload' => $object,
        ]);

        $orderUpdates = ['payment_status' => 'failed'];
        if ($order->status === 'pending') {
            $orderUpdates['status'] = 'cancelled';
            $orderUpdates['cancelled_at'] = now();
        }
        $order->update($orderUpdates);

        $this->inventoryService->releaseForOrder($order, $order->user_id, 'Thanh toán Stripe thất bại hoặc hết hạn');
        $this->couponCalculator->releaseForOrder($order);

        PaymentEvent::create([
            'payment_id' => $payment->id,
            'order_id' => $order->id,
            'provider' => 'stripe',
            'external_event_id' => $eventId,
            'event_type' => $eventType,
            'status' => 'processed',
            'amount' => $payment->amount,
            'currency' => $payment->currency,
            'note' => 'Cập nhật thất bại/hết hạn thanh toán Stripe và hoàn tồn kho.',
            'payload' => $rawEvent,
            'created_at' => now(),
        ]);

        return ['duplicate' => false, 'status' => 'processed', 'event_type' => $eventType];
    }

    private function writeAudit(User $actor, string $action, int $paymentId, array $old, array $new): void
    {
        DB::table('audit_logs')->insert([
            'user_id' => $actor->id,
            'action' => $action,
            'auditable_type' => Payment::class,
            'auditable_id' => $paymentId,
            'old_values' => json_encode($old),
            'new_values' => json_encode($new),
            'created_at' => now(),
        ]);
    }
}
