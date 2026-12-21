<?php

namespace App\Modules\Reports\Services;

use App\Modules\Authentication\Models\User;
use App\Modules\Orders\Http\Requests\ListOrdersRequest;
use App\Modules\Orders\Models\Order;
use App\Modules\Orders\Services\OrderAccess;
use App\Modules\ProductApprovals\Models\ProductApprovalRequest;
use Illuminate\Database\Eloquent\Builder;

/** What each role needs on arrival. Employees get their own work only and never a shop-wide amount of money. */
class DashboardReport
{
    private const OPEN = ['pending', 'confirmed', 'processing', 'shipping'];

    public function __construct(private SalesReport $sales, private StockReport $stock, private OrderAccess $access) {}

    public function forAdmin(): array
    {
        $month = ReportPeriod::thisMonth();
        $today = ReportPeriod::today();
        $waiting = ProductApprovalRequest::where('status', 'pending');

        return [
            'role' => 'admin',
            'today' => ['revenue' => $this->sales->revenue($today)['total'], 'orders' => $this->sales->placedOrders($today)->count()],
            'month' => [
                'period' => $month->toArray(), 'revenue' => $this->sales->revenue($month),
                'orders' => $this->sales->placedOrders($month)->count(), 'series' => $this->sales->series($month),
            ],
            'top_products' => $this->sales->topProducts($month, 5),
            'orders' => [
                'new' => $this->actionable(Order::where('status', 'pending'))->count(),
                'cancel_requests' => ListOrdersRequest::queue(Order::query(), 'cancel_requests', 0)->count(),
                'needs_refund' => Order::where('status', 'cancelled')->where('payment_status', 'paid')->count(),
                'list' => $this->briefs(Order::query()->orderByDesc('id')->limit(6)),
            ],
            'low_stock' => $this->lowStock(),
            'approvals' => ['pending' => (clone $waiting)->count(), 'list' => $this->requests($waiting->orderBy('id'))],
        ];
    }

    /** A part is null when the employee's role lacks the permission for it. */
    public function forStaff(User $staff): array
    {
        return [
            'role' => 'staff',
            'orders' => $this->may($staff, OrderAccess::PERMISSION) ? $this->staffOrders($staff) : null,
            'low_stock' => $this->may($staff, 'manage_inventory') ? $this->lowStock() : null,
            'approvals' => $this->may($staff, 'manage_products') ? $this->staffApprovals($staff) : null,
        ];
    }

    private function staffOrders(User $staff): array
    {
        $open = fn () => $this->actionable($this->access->visibleTo($staff)->whereIn('status', self::OPEN));

        return [
            'new' => $open()->where('status', 'pending')->count(),
            'mine' => $open()->where('assigned_to', $staff->id)->count(),
            'cancel_requests' => $open()->whereNotNull('cancel_requested_at')->count(),
            // Customers waiting for an answer first, then the oldest order.
            'list' => $this->briefs($open()->orderByRaw('case when cancel_requested_at is null then 1 else 0 end')->orderBy('id')->limit(8)),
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

    /** Leaves out prepaid orders the customer has not paid yet: nobody can process them. Mirrors Order::isAwaitingPayment(). */
    private function actionable(Builder $orders): Builder
    {
        return $orders->where(fn ($q) => $q->where('status', '!=', 'pending')->orWhereNotIn('payment_method', Order::PREPAID)->orWhere('payment_status', 'paid'));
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
