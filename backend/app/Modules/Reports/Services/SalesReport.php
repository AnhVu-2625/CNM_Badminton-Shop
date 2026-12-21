<?php

namespace App\Modules\Reports\Services;

use App\Modules\Orders\Models\Order;
use App\Modules\Orders\Models\OrderItem;
use App\Modules\Orders\Services\OrderWorkflow;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Query\Builder as QueryBuilder;

/**
 * Revenue = total of orders that are completed AND fully paid, on the day they were completed.
 * Cancelled, returned and refunded orders never count. A partly refunded order does not count either:
 * the refunded amount is not stored yet (M05), so it is listed under "excluded" for manual checking.
 */
class SalesReport
{
    public function summary(ReportPeriod $period): array
    {
        return [
            'period' => $period->toArray(),
            'revenue' => $this->revenue($period),
            'series' => $this->series($period),
            'orders' => $this->orders($period),
            'top_products' => $this->topProducts($period),
        ];
    }

    /** @return array{total: int, orders: int, average: int, goods: int, discount: int, shipping: int} goods - discount + shipping = total */
    public function revenue(ReportPeriod $period): array
    {
        $sum = $this->revenueOrders($period)->toBase()
            ->selectRaw('count(*) as orders, sum(total) as total, sum(subtotal) as goods, sum(discount_amount) as discount, sum(shipping_fee) as shipping')->first();
        $orders = (int) $sum->orders;
        $total = $this->dong($sum->total);

        return [
            'total' => $total, 'orders' => $orders, 'average' => $orders ? intdiv($total, $orders) : 0,
            'goods' => $this->dong($sum->goods), 'discount' => $this->dong($sum->discount), 'shipping' => $this->dong($sum->shipping),
        ];
    }

    /** @return list<array{date: string, revenue: int, orders: int}> */
    public function series(ReportPeriod $period): array
    {
        $query = $this->revenueOrders($period);
        $day = ReportPeriod::shopDay('coalesce(completed_at, created_at)', $query->getConnection());
        $series = array_fill_keys($period->buckets(), ['revenue' => 0, 'orders' => 0]);

        foreach ($query->toBase()->selectRaw("$day as day, sum(total) as revenue, count(*) as orders")->groupByRaw($day)->get() as $row) {
            $bucket = $period->bucket((string) $row->day);
            $series[$bucket]['revenue'] += $this->dong($row->revenue);
            $series[$bucket]['orders'] += (int) $row->orders;
        }

        return array_map(fn ($date, $values) => ['date' => $date, ...$values], array_keys($series), $series);
    }

    /** Orders placed in the period, whatever became of them. */
    public function orders(ReportPeriod $period): array
    {
        $rows = $this->placedOrders($period)->toBase()
            ->selectRaw('status, payment_status, count(*) as amount, sum(total) as total')->groupBy('status', 'payment_status')->get();
        $group = fn ($matching) => ['orders' => (int) $matching->sum('amount'), 'total' => $this->dong($matching->sum('total'))];

        return [
            'total' => (int) $rows->sum('amount'),
            'by_status' => collect(OrderWorkflow::LABELS)->map(fn ($label, $status) => (int) $rows->where('status', $status)->sum('amount'))->all(),
            'excluded' => [
                'cancelled' => $group($rows->where('status', 'cancelled')),
                'needs_refund' => $group($rows->where('status', 'cancelled')->where('payment_status', 'paid')),
                'refunded' => $group($rows->where('payment_status', 'refunded')),
                'partial_refund' => $group($rows->where('payment_status', 'partial_refund')),
            ],
        ];
    }

    /** @return list<array{product_id: ?int, name: string, quantity: int, sales: int, orders: int}> */
    public function topProducts(ReportPeriod $period, int $limit = 10): array
    {
        return $this->productSales($period)->limit($limit)->get()->map(fn ($row) => [
            'product_id' => $row->product_id === null ? null : (int) $row->product_id, 'name' => $row->name,
            'quantity' => (int) $row->quantity, 'sales' => $this->dong($row->sales), 'orders' => (int) $row->orders,
        ])->all();
    }

    /** Best sellers from the same orders as the revenue. Line totals are before the order's coupon. */
    public function productSales(ReportPeriod $period): QueryBuilder
    {
        // Renamed products stay one row; products deleted for good are told apart by the name on the order.
        $deletedName = 'case when product_id is null then product_name end';

        return OrderItem::query()->toBase()->whereIn('order_id', $this->revenueOrders($period)->select('id')->toBase())
            ->selectRaw('product_id, max(product_name) as name, sum(quantity) as quantity, sum(line_total) as sales, count(distinct order_id) as orders')
            ->groupByRaw("product_id, $deletedName")->orderByDesc('quantity')->orderByDesc('sales')->orderBy('name');
    }

    public function revenueOrders(ReportPeriod $period): Builder
    {
        [$start, $end] = $period->bounds();

        return Order::query()->where('status', 'completed')->where('payment_status', 'paid')
            ->where(fn ($query) => $query
                ->where(fn ($q) => $q->where('completed_at', '>=', $start)->where('completed_at', '<', $end))
                // Orders completed before M06 recorded the time (e.g. the seeded one).
                ->orWhere(fn ($q) => $q->whereNull('completed_at')->where('created_at', '>=', $start)->where('created_at', '<', $end)));
    }

    public function placedOrders(ReportPeriod $period): Builder
    {
        [$start, $end] = $period->bounds();

        return Order::query()->where('created_at', '>=', $start)->where('created_at', '<', $end);
    }

    private function dong(mixed $amount): int
    {
        return (int) round((float) $amount);
    }
}
