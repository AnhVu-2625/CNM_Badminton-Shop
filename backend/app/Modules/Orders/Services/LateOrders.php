<?php

namespace App\Modules\Orders\Services;

use App\Modules\Orders\Models\Order;
use Illuminate\Database\Eloquent\Builder;

/** Orders that have been standing still for too long. filter() and reason() must describe the same orders. */
class LateOrders
{
    public const CONFIRM_HOURS = 24;

    public const SEND_HOURS = 24;

    public const DELIVERY_DAYS = 5;

    /** After this many failed deliveries the parcel comes back and someone has to decide. */
    public const MAX_DELIVERIES = 3;

    public function filter(Builder $orders): Builder
    {
        return $orders->where(fn ($late) => $late
            ->where(fn ($query) => $query->where('status', 'pending')
                ->whereRaw('coalesce(placed_at, created_at) <= ?', [now()->subHours(self::CONFIRM_HOURS)]))
            ->orWhere(fn ($query) => $query->whereIn('status', ['confirmed', 'processing'])
                ->whereRaw('coalesce(confirmed_at, created_at) <= ?', [now()->subHours(self::SEND_HOURS)]))
            ->orWhere(fn ($query) => $query->where('status', 'shipping')->where(fn ($parcel) => $parcel
                ->whereHas('shipment', fn ($shipment) => $shipment->where('shipped_at', '<=', now()->subDays(self::DELIVERY_DAYS)))
                ->orWhereHas('failedDeliveries', operator: '>=', count: self::MAX_DELIVERIES))));
    }

    /** What is late about this order, or null. */
    public function reason(Order $order): ?string
    {
        if ($order->isAwaitingPayment()) {
            return null; // The customer still has to pay; the shop cannot do anything yet.
        }

        return match ($order->status) {
            'pending' => ($order->placed_at ?? $order->created_at) <= now()->subHours(self::CONFIRM_HOURS)
                ? 'Chờ duyệt quá '.self::CONFIRM_HOURS.' giờ' : null,
            'confirmed', 'processing' => ($order->confirmed_at ?? $order->created_at) <= now()->subHours(self::SEND_HOURS)
                ? 'Chưa gửi hàng quá '.self::SEND_HOURS.' giờ' : null,
            'shipping' => match (true) {
                $this->failures($order) >= self::MAX_DELIVERIES => 'Giao '.self::MAX_DELIVERIES.' lần không thành công',
                $order->shipment?->shipped_at <= now()->subDays(self::DELIVERY_DAYS)
                    && $order->shipment?->shipped_at !== null => 'Đang giao quá '.self::DELIVERY_DAYS.' ngày',
                default => null,
            },
            default => null,
        };
    }

    public function failures(Order $order): int
    {
        return $order->failed_deliveries_count ?? $order->failedDeliveries()->count();
    }
}
