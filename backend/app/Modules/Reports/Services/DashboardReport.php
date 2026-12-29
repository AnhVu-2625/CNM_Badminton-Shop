<?php

namespace App\Modules\Reports\Services;

use App\Modules\Authentication\Models\User;
use App\Modules\CartCheckout\Services\CounterSale;
use App\Modules\Orders\Http\Requests\ListOrdersRequest;
use App\Modules\Orders\Models\Order;
use App\Modules\Orders\Services\OrderAccess;
use App\Modules\ProductApprovals\Models\ProductApprovalRequest;
use Illuminate\Database\Eloquent\Builder;

/** What each role needs on arrival. Employees get their own work only and never a shop-wide amount of money. */
class DashboardReport
{
    private const OPEN = ['pending', 'confirmed', 'processing', 'shipping'];

    /** Confirmed and waiting to be packed. "processing" only exists on old orders. */
    private const TO_SHIP = ['confirmed', 'processing'];

    public function __construct(
        private SalesReport $sales,
        private StockReport $stock,
        private OrderAccess $access,
        private ActivityLog $activity,
        private CounterSale $counter,
    ) {}

    public function forAdmin(): array
    {
        $month = ReportPeriod::thisMonth();
        $today = ReportPeriod::today();
        $waiting = ProductApprovalRequest::where('status', 'pending');

        return [
            'role' => 'admin',
            'today' => ['revenue' => $this->sales->revenue($today)['total'], 'orders' => $this->sales->placedOrders($today)->count()],
            'yesterday' => ['revenue' => $this->sales->revenue($today->previous())['total']],
            'month' => [
                'period' => $month->toArray(), 'revenue' => $this->sales->revenue($month),
                'orders' => $this->sales->placedOrders($month)->count(), 'series' => $this->sales->series($month),
            ],
            'top_products' => $this->sales->topProducts($month, 5),
            'orders' => [
                'new' => $this->queue(Order::query(), 'to_confirm'),
                ...collect(['awaiting_transfer', 'cancel_requests', 'needs_refund', 'unassigned'])
                    ->mapWithKeys(fn ($queue) => [$queue => $this->queue(Order::query(), $queue)])->all(),
                'delivery' => $this->delivery(fn () => Order::query()),
                'list' => $this->briefs(Order::query()->orderByDesc('id')->limit(6)),
            ],
            'low_stock' => $this->lowStock(),
            'approvals' => ['pending' => (clone $waiting)->count(), 'list' => $this->requests($waiting->orderBy('id'))],
            'activity' => $this->activity->latest(Order::query(), stock: true, approvals: true),
            'can_sell' => true,
        ];
    }

    /** A part is null when the employee's role lacks the permission for it. */
    public function forStaff(User $staff): array
    {
        $handlesOrders = $this->may($staff, OrderAccess::PERMISSION);
        $handlesStock = $this->may($staff, 'manage_inventory');

        return [
            'role' => 'staff',
            'orders' => $handlesOrders ? $this->staffOrders($staff) : null,
            'low_stock' => $handlesStock ? $this->lowStock() : null,
            'approvals' => $this->may($staff, 'manage_products') ? $this->staffApprovals($staff) : null,
            'activity' => $this->activity->latest($handlesOrders ? $this->access->visibleTo($staff) : null, stock: $handlesStock, approvals: false),
            'can_sell' => $this->counter->allows($staff),
        ];
    }

    private function staffOrders(User $staff): array
    {
        $visible = fn () => $this->access->visibleTo($staff);
        $open = fn () => ListOrdersRequest::actionable($this->access->visibleTo($staff)->whereIn('status', self::OPEN));

        return [
            'new' => $this->queue($visible(), 'to_confirm'),
            'mine' => $this->queue($visible(), 'my_work', $staff->id),
            'awaiting_transfer' => $this->queue($visible(), 'awaiting_transfer'),
            'cancel_requests' => $this->queue($visible(), 'cancel_requests'),
            'delivery' => $this->delivery($visible),
            // Customers waiting for an answer first, then the oldest order.
            'list' => $this->briefs($open()->orderByRaw('case when cancel_requested_at is null then 1 else 0 end')->orderBy('id')->limit(8)),
        ];
    }

    /**
     * The packing and delivery station: parcels on their way and what to send next, longest wait first.
     *
     * @param  callable(): Builder  $orders
     */
    private function delivery(callable $orders): array
    {
        $waiting = fn () => $orders()->whereIn('status', self::TO_SHIP);
        $moving = fn () => $orders()->where('status', 'shipping');

        return [
            'waiting' => $waiting()->count(),
            'moving' => $moving()->count(),
            'next' => $waiting()->with('items')->orderByRaw('coalesce(confirmed_at, created_at)')->orderBy('id')->limit(4)->get()
                ->map(fn (Order $order) => $this->parcel($order, $order->confirmed_at ?? $order->created_at))->all(),
            'shipping' => $moving()->with(['items', 'shipment'])->get()
                ->map(fn (Order $order) => [
                    ...$this->parcel($order, $order->shipment?->shipped_at ?? $order->updated_at),
                    'carrier' => $order->shipment?->carrier, 'tracking_code' => $order->shipment?->tracking_code,
                ])->sortBy('since')->take(2)->values()->all(),
        ];
    }

    private function parcel(Order $order, mixed $since): array
    {
        return [
            ...$order->only(['id', 'code', 'customer_name']), 'since' => $since,
            'cancel_requested' => $order->cancel_requested_at !== null, 'items' => (int) $order->items->sum('quantity'),
        ];
    }

    private function staffApprovals(User $staff): array
    {
        $own = ProductApprovalRequest::where('submitted_by', $staff->id);
        $counts = (clone $own)->toBase()->groupBy('status')->selectRaw('status, count(*) as amount')->pluck('amount', 'status');

        return [
            ...collect(['pending', 'approved', 'rejected'])->mapWithKeys(fn ($status) => [$status => (int) ($counts[$status] ?? 0)])->all(),
            'list' => $this->requests($own->orderByDesc('id')),
        ];
    }

    /** The same work lists as the order page (M06), so a number always matches the page it links to. */
    private function queue(Builder $orders, string $queue, int $userId = 0): int
    {
        return ListOrdersRequest::queue($orders, $queue, $userId)->count();
    }

    private function briefs(Builder $orders): array
    {
        return $orders->get()->map(fn (Order $order) => [
            ...$order->only(['id', 'code', 'customer_name', 'status', 'total', 'created_at']),
            'awaiting_payment' => $order->isAwaitingPayment(),
            'cancel_requested' => $order->cancel_requested_at !== null,
            'assigned' => $order->assigned_to !== null,
        ])->all();
    }

    private function lowStock(): array
    {
        return ['count' => $this->stock->lowCount(), 'list' => $this->stock->lowest()];
    }

    private function requests(Builder $requests): array
    {
        return $requests->with(['product:id,name', 'submitter:id,name'])->limit(5)->get()->map(fn (ProductApprovalRequest $request) => [
            ...$request->only(['id', 'type', 'status', 'reason']),
            'name' => $request->product?->name ?? $request->proposed_data['name'] ?? 'Sản phẩm mới',
            'submitter' => $request->submitter?->name,
            'at' => $request->reviewed_at ?? $request->submitted_at,
        ])->all();
    }

    private function may(User $user, string $permission): bool
    {
        return $user->roles()->whereHas('permissions', fn ($query) => $query->where('name', $permission))->exists();
    }
}
