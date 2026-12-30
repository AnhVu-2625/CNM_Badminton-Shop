<?php

namespace App\Modules\Reports\Services;

use App\Modules\Catalog\Models\Product;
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
    private const WEEKS = 6;

    /** First hour of morning, noon, afternoon and evening in the shop. */
    private const SLOTS = [0, 11, 14, 18];

    /** The checkout (M04) stores this as the second address line of orders delivered to a court. */
    private const COURT = 'Sân cầu lông';

    private const GEAR = ['vot-cau-long', 'giay-cau-long'];

    private const LEADERS = 4;

    public function __construct(private StockReport $stock) {}

    public function summary(ReportPeriod $period): array
    {
        return [
            'period' => $period->toArray(),
            'revenue' => $this->revenue($period),
            'previous' => [...$period->previous()->toArray(), 'revenue' => $this->revenue($period->previous())],
            'weeks' => $this->weeks($period),
            'series' => $this->series($period),
            'orders' => $this->orders($period),
            'rush_hours' => $this->rushHours($period),
            'delivery' => $this->delivery($period),
            'top_products' => $this->topProducts($period),
            'leaders' => $this->leaders($period),
        ];
    }

    /** @return array{total: int, orders: int, average: int, goods: int, discount: int, shipping: int} goods - discount + shipping = total */
    public function revenue(ReportPeriod $period): array
    {
        $sum = $this->revenueOrders($period)->toBase()
            ->selectRaw('count(*) as orders, sum(total) as total, sum(subtotal) as goods')
            ->selectRaw('sum(discount_amount) as discount, sum(shipping_fee) as shipping')
            ->first();
        $orders = (int) $sum->orders;
        $total = $this->dong($sum->total);

        return [
            'total' => $total,
            'orders' => $orders,
            'average' => $orders ? intdiv($total, $orders) : 0,
            'goods' => $this->dong($sum->goods),
            'discount' => $this->dong($sum->discount),
            'shipping' => $this->dong($sum->shipping),
        ];
    }

    /** @return list<array{date: string, revenue: int, orders: int}> */
    public function series(ReportPeriod $period): array
    {
        $query = $this->revenueOrders($period);
        $day = ReportPeriod::shopDay('coalesce(completed_at, created_at)', $query->getConnection());
        $series = array_fill_keys($period->buckets(), ['revenue' => 0, 'orders' => 0]);

        $rows = $query->toBase()
            ->selectRaw("$day as day, sum(total) as revenue, count(*) as orders")
            ->groupByRaw($day)
            ->get();
        foreach ($rows as $row) {
            $bucket = $period->bucket((string) $row->day);
            $series[$bucket]['revenue'] += $this->dong($row->revenue);
            $series[$bucket]['orders'] += (int) $row->orders;
        }

        return array_map(fn ($date, $values) => ['date' => $date, ...$values], array_keys($series), $series);
    }

    /** @return list<array{from: string, to: string, revenue: int, orders: int}> the last weeks up to the end of the period, oldest first */
    public function weeks(ReportPeriod $period): array
    {
        $days = $this->series($period->lastWeeks(self::WEEKS));

        return array_map(fn (array $week) => [
            'from' => $week[0]['date'],
            'to' => end($week)['date'],
            'revenue' => array_sum(array_column($week, 'revenue')),
            'orders' => array_sum(array_column($week, 'orders')),
        ], array_chunk($days, 7));
    }

    /** @return list<list<int>> orders placed: one row per part of the day (see SLOTS), Monday to Sunday in each */
    public function rushHours(ReportPeriod $period): array
    {
        $query = $this->placedOrders($period);
        $day = ReportPeriod::shopDay('created_at', $query->getConnection());
        $hour = ReportPeriod::shopHour('created_at', $query->getConnection());
        $grid = array_fill(0, count(self::SLOTS), array_fill(0, 7, 0));

        $rows = $query->toBase()
            ->selectRaw("$day as day, $hour as hour, count(*) as orders")
            ->groupByRaw("$day, $hour")
            ->get();
        foreach ($rows as $row) {
            // The last slot that has already started at this hour.
            $slot = count(array_filter(self::SLOTS, fn ($start) => $start <= (int) $row->hour)) - 1;
            $weekday = (int) date('N', strtotime((string) $row->day)) - 1;
            $grid[$slot][$weekday] += (int) $row->orders;
        }

        return $grid;
    }

    /** @return array{court: int, home: int} online orders placed in the period; counter sales are not delivered */
    public function delivery(ReportPeriod $period): array
    {
        $online = $this->placedOrders($period)->where('source', 'online');
        $court = (clone $online)->where('shipping_address->line2', self::COURT)->count();

        return ['court' => $court, 'home' => $online->count() - $court];
    }

    /** Orders placed in the period, whatever became of them. */
    public function orders(ReportPeriod $period): array
    {
        $rows = $this->placedOrders($period)->toBase()
            ->selectRaw('status, payment_status, payment_method, count(*) as amount, sum(total) as total')
            ->groupBy('status', 'payment_status', 'payment_method')->get();
        $group = fn ($matching) => ['orders' => (int) $matching->sum('amount'), 'total' => $this->dong($matching->sum('total'))];

        return [
            'total' => (int) $rows->sum('amount'),
            'by_status' => collect(OrderWorkflow::LABELS)
                ->map(fn ($label, $status) => (int) $rows->where('status', $status)->sum('amount'))
                ->all(),
            'by_payment' => $rows->groupBy('payment_method')
                ->map(fn ($orders) => (int) $orders->sum('amount'))
                ->sortDesc()
                ->all(),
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
            'product_id' => $row->product_id === null ? null : (int) $row->product_id,
            'name' => $row->name,
            'quantity' => (int) $row->quantity,
            'sales' => $this->dong($row->sales),
            'orders' => (int) $row->orders,
        ])->all();
    }

    /**
     * Products that brought in the most money, with what is left of them. The first few of each group are returned,
     * so the page can switch between "all", rackets and shoes ("gear") and the rest ("other") without asking again.
     */
    public function leaders(ReportPeriod $period): array
    {
        $sold = $this->productSales($period)->get()->sortByDesc(fn ($row) => (float) $row->sales);
        $ids = $sold->pluck('product_id')->filter()->values()->all();
        $products = Product::withTrashed()->with('category:id,slug')->findMany($ids, ['id', 'category_id', 'sku', 'thumbnail'])->keyBy('id');
        $before = $this->productSales($period->previous())->get()->whereNotNull('product_id')->keyBy('product_id');
        $stock = $this->stock->ofProducts($ids);

        $leaders = $sold->map(function ($row) use ($products, $before, $stock) {
            $product = $products[$row->product_id] ?? null;
            $category = $product?->category?->slug;

            return [
                'product_id' => $product?->id,
                'name' => $row->name,
                'sku' => $product?->sku,
                'thumbnail' => $product?->thumbnail,
                'category' => $category,
                'group' => in_array($category, self::GEAR) ? 'gear' : 'other',
                'quantity' => (int) $row->quantity,
                'orders' => (int) $row->orders,
                'sales' => $this->dong($row->sales),
                'previous_sales' => $this->dong($before[$row->product_id]->sales ?? 0),
                'stock' => $stock[$row->product_id] ?? null,
            ];
        });

        return $leaders->groupBy('group')
            ->flatMap(fn ($group) => $group->take(self::LEADERS))
            ->sortByDesc('sales')
            ->values()
            ->all();
    }

    /** Best sellers from the same orders as the revenue. Line totals are before the order's coupon. */
    public function productSales(ReportPeriod $period): QueryBuilder
    {
        // Renamed products stay one row; products deleted for good are told apart by the name on the order.
        $deletedName = 'case when product_id is null then product_name end';

        return OrderItem::query()->toBase()->whereIn('order_id', $this->revenueOrders($period)->select('id')->toBase())
            ->selectRaw('product_id, max(product_name) as name, count(distinct order_id) as orders')
            ->selectRaw('sum(quantity) as quantity, sum(line_total) as sales')
            ->groupByRaw("product_id, $deletedName")
            ->orderByDesc('quantity')
            ->orderByDesc('sales')
            ->orderBy('name');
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
