<?php

namespace App\Modules\Reports\Services;

use App\Modules\Orders\Models\Order;
use App\Modules\Orders\Services\OrderWorkflow;
use Carbon\CarbonImmutable;
use DateTimeInterface;
use Generator;
use Illuminate\Database\Eloquent\Builder;
use Symfony\Component\HttpFoundation\StreamedResponse;

/** Rows are read in batches and sent as they are read, so a year of orders neither fills the memory nor blocks. */
class CsvExport
{
    private const BATCH = 500;

    private const ORDER_HEADER = [
        'Mã đơn', 'Ngày đặt', 'Ngày hoàn thành', 'Khách hàng', 'Trạng thái', 'Thanh toán',
        'Tiền hàng', 'Giảm giá', 'Phí giao', 'Tổng tiền', 'Tính vào doanh thu',
    ];

    private const PRODUCT_HEADER = ['Sản phẩm', 'Số lượng bán', 'Số đơn', 'Tiền hàng trước giảm giá'];

    private const STOCK_HEADER = [
        'SKU', 'Sản phẩm', 'Phân loại', 'Tồn hiện tại', 'Đang giữ', 'Bán được',
        'Mức tối thiểu', 'Sắp hết', 'Nhập trong kỳ', 'Xuất trong kỳ',
    ];

    private const PAYMENT_LABELS = [
        'unpaid' => 'Chưa thanh toán', 'pending' => 'Đang chờ thanh toán', 'paid' => 'Đã thanh toán',
        'failed' => 'Thất bại', 'refunded' => 'Đã hoàn tiền', 'partial_refund' => 'Đã hoàn một phần',
    ];

    public function __construct(private SalesReport $sales, private StockReport $stock) {}

    public function download(string $type, ReportPeriod $period): StreamedResponse
    {
        [$name, $header, $rows] = match ($type) {
            'revenue' => ['doanh-thu', self::ORDER_HEADER, fn () => $this->orders($this->sales->revenueOrders($period))],
            'orders' => ['don-hang', self::ORDER_HEADER, fn () => $this->orders($this->sales->placedOrders($period))],
            'products' => ['ban-chay', self::PRODUCT_HEADER, fn () => $this->products($period)],
            'stock' => ['ton-kho', self::STOCK_HEADER, fn () => $this->stockRows($period)],
        };
        $file = "{$name}_{$period->from->toDateString()}_{$period->to->toDateString()}.csv";

        return response()->streamDownload(function () use ($header, $rows) {
            $out = fopen('php://output', 'w');
            fwrite($out, "\u{FEFF}"); // Excel needs the BOM to read Vietnamese.
            fputcsv($out, $header, escape: '');
            foreach ($rows() as $row) {
                fputcsv($out, array_map($this->cell(...), $row), escape: '');
            }
            fclose($out);
        }, $file, [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Cache-Control' => 'no-store, private',
        ]);
    }

    private function orders(Builder $orders): Generator
    {
        foreach ($orders->lazyById(self::BATCH) as $order) {
            /** @var Order $order */
            $isRevenue = $order->status === 'completed' && $order->payment_status === 'paid';
            yield [
                $order->code,
                $this->time($order->created_at),
                $this->time($order->completed_at),
                $order->customer_name,
                OrderWorkflow::LABELS[$order->status],
                self::PAYMENT_LABELS[$order->payment_status],
                (float) $order->subtotal,
                (float) $order->discount_amount,
                (float) $order->shipping_fee,
                (float) $order->total,
                $isRevenue ? (float) $order->total : 0,
            ];
        }
    }

    private function products(ReportPeriod $period): Generator
    {
        foreach ($this->sales->productSales($period)->cursor() as $row) {
            yield [$row->name, (int) $row->quantity, (int) $row->orders, (float) $row->sales];
        }
    }

    private function stockRows(ReportPeriod $period): Generator
    {
        foreach ($this->stock->withMovements($period)->cursor() as $item) {
            $row = $this->stock->row($item);
            yield [
                $row['sku'], $row['product'], $row['variant'], $row['quantity'], $row['reserved'], $row['sellable'],
                $row['min_stock'], $row['low'] ? 'Có' : '', $row['moved_in'], $row['moved_out'],
            ];
        }
    }

    private function time(?DateTimeInterface $time): string
    {
        return $time ? CarbonImmutable::instance($time)->setTimezone(ReportPeriod::TIMEZONE)->format('Y-m-d H:i') : '';
    }

    /** Customers choose their own names: text that a spreadsheet would run as a formula is made plain text. */
    private function cell(mixed $value): mixed
    {
        return is_string($value) && preg_match('/^\s*[=+\-@]/u', $value) ? "'".$value : $value;
    }
}
