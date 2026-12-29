<?php

namespace App\Modules\Orders\Services;

use App\Modules\Authentication\Models\User;
use App\Modules\BadmintonUtilities\Services\Stringing;
use App\Modules\CartCheckout\Services\BankTransfer;
use App\Modules\Orders\Models\Order;
use App\Modules\Orders\Models\OrderHistory;
use App\Modules\Orders\Models\OrderItem;

/** Shapes orders for the API. Customers never receive staff names or internal notes. */
class OrderPresenter
{
    public const DETAILS = ['items.product.category:id,name,slug', 'shipment', 'histories.actor:id,name,deleted_at'];

    /** Notes on these actions are written to the customer; the rest stay between staff. */
    private const PUBLIC_NOTES = ['cancelled', 'cancel_requested', 'cancel_rejected'];

    private const COMMON = [
        'id', 'code', 'status', 'payment_status', 'payment_method', 'subtotal', 'discount_amount', 'shipping_fee', 'total',
        'coupon_code', 'customer_name', 'customer_email', 'customer_phone', 'shipping_address', 'note',
        'source', 'created_at', 'placed_at', 'cancel_reason', 'cancel_requested_at',
    ];

    /** @var list<int>|null loaded once per request, a list page shows many orders */
    private ?array $activeStaff = null;

    public function __construct(private OrderWorkflow $workflow, private BankTransfer $transfer, private OrderAccess $access) {}

    public function forCustomer(Order $order): array
    {
        return [
            ...$this->common($order),
            'cancel' => $this->workflow->customerCancel($order),
            'bank_transfer' => $this->transfer->instructions($order),
            ...$this->timeline($order, fn (OrderHistory $h) => $h->action === 'assigned' ? null : [
                'note' => in_array($h->action, self::PUBLIC_NOTES) ? $h->note : null,
            ]),
        ];
    }

    public function forStaff(Order $order, User $staff): array
    {
        $open = $this->workflow->nextFor($order, $staff) !== [] || $order->cancel_requested_at;

        return [
            ...$this->common($order),
            'assignee' => $order->assignee ? [
                ...$order->assignee->only(['id', 'name']),
                // False when the employee was locked or lost the permission: an admin has to reassign the order.
                'available' => in_array($order->assigned_to, $this->activeStaff ??= $this->access->staff()->pluck('id')->all()),
            ] : null,
            'next' => $this->workflow->nextFor($order, $staff),
            'can_claim' => $open && ! $order->assigned_to && ! $staff->hasRole('ADMIN'),
            'awaits_transfer' => $this->workflow->awaitsTransfer($order),
            'can_refund' => $staff->hasRole('ADMIN') && $this->workflow->canRefundTransfer($order),
            'needs_refund' => $order->status === 'cancelled' && $order->payment_status === 'paid',
            ...$this->timeline($order, fn (OrderHistory $h) => ['note' => $h->note, 'actor' => $h->actor?->name]),
        ];
    }

    private function common(Order $order): array
    {
        return [
            ...$order->only(self::COMMON),
            'awaiting_payment' => $order->isAwaitingPayment(),
            'string_reminder' => $order->stringReminder,
            'can_remind' => Stringing::eligible($order),
            'items' => $order->items->map(fn (OrderItem $item) => [
                ...$item->only(['id', 'product_id', 'variant_id', 'product_name', 'variant_name', 'sku', 'quantity', 'unit_price', 'line_total', 'stringing']),
                'product' => $item->relationLoaded('product')
                    ? $item->product?->only(['id', 'name', 'slug', 'thumbnail', 'specs', 'status', 'category']) : null,
            ]),
            'shipment' => $order->relationLoaded('shipment')
                ? $order->shipment?->only(['carrier', 'tracking_code', 'status', 'shipped_at', 'delivered_at']) : null,
        ];
    }

    private function timeline(Order $order, callable $describe): array
    {
        if (! $order->relationLoaded('histories')) {
            return [];
        }
        $placed = ['action' => 'placed', 'at' => $order->placed_at ?? $order->created_at, 'note' => null];

        return ['timeline' => $order->histories->map(function (OrderHistory $h) use ($describe) {
            $extra = $describe($h);

            return $extra === null ? null : ['action' => $h->action, 'at' => $h->created_at, ...$extra];
        })->filter()->prepend($placed)->values()];
    }
}
