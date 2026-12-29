<?php

namespace App\Modules\Orders\Services;

use App\Modules\Orders\Models\Order;
use Illuminate\Database\Eloquent\Builder;

/** The work lists of the shop. The order page and the dashboard (M13) use the same ones, so a number always matches its page. */
class OrderQueues
{
    public const NAMES = ['open', 'late', 'to_confirm', 'awaiting_transfer', 'cancel_requests', 'needs_refund', 'unassigned', 'mine', 'my_work'];

    private const OPEN = ['pending', 'confirmed', 'processing', 'shipping'];

    public function __construct(private OrderAccess $access, private LateOrders $late) {}

    /** @param  int  $userId  whose work "mine" and "my_work" are about */
    public function filter(Builder $orders, string $queue, int $userId): Builder
    {
        return match ($queue) {
            'open' => $this->actionable($orders->whereIn('status', self::OPEN)),
            'late' => $this->actionable($this->late->filter($orders)),
            'to_confirm' => $this->actionable($orders->where('status', 'pending')),
            'awaiting_transfer' => $orders->where('status', 'pending')
                ->where('payment_method', 'bank_transfer')
                ->where('payment_status', 'pending'),
            'cancel_requests' => $orders->whereNotNull('cancel_requested_at'),
            'needs_refund' => $orders->where('status', 'cancelled')->where('payment_status', 'paid'),
            'unassigned' => $this->withoutActiveStaff($orders->whereIn('status', self::OPEN)),
            'mine' => $orders->where('assigned_to', $userId),
            'my_work' => $this->actionable($orders->where('assigned_to', $userId)->whereIn('status', self::OPEN)),
        };
    }

    /** Leaves out prepaid orders the customer has not paid yet: nobody can process them. Mirrors Order::isAwaitingPayment(). */
    private function actionable(Builder $orders): Builder
    {
        return $orders->where(fn ($query) => $query
            ->where('status', '!=', 'pending')
            ->orWhereNotIn('payment_method', Order::PREPAID)
            ->orWhere('payment_status', 'paid'));
    }

    /** Nobody took the order, or the person who did was locked, deleted or lost the permission. */
    private function withoutActiveStaff(Builder $orders): Builder
    {
        return $orders->where(fn ($query) => $query
            ->whereNull('assigned_to')
            ->orWhereNotIn('assigned_to', $this->access->staff()->select('users.id')));
    }
}
