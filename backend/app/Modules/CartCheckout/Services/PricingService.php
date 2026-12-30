<?php

namespace App\Modules\CartCheckout\Services;

/** The only place that turns lines into an amount to pay. All amounts are whole VND. */
class PricingService
{
    public const FREE_SHIPPING_FROM = 1_000_000;

    public const SHIPPING_FEE = 30_000;

    public function vnd(mixed $amount): int
    {
        return (int) round((float) $amount);
    }

    /** Sold over the counter: nothing to ship, and coupons belong to customer accounts. */
    public function counterTotals(int $subtotal): array
    {
        return ['subtotal' => $subtotal, 'discount' => 0, 'shipping_fee' => 0, 'total' => $subtotal];
    }

    public function totals(int $subtotal, int $discount = 0): array
    {
        $discount = min($discount, $subtotal);
        $isFree = $subtotal === 0 || $subtotal >= self::FREE_SHIPPING_FROM;
        $shipping = $isFree ? 0 : self::SHIPPING_FEE;

        return [
            'subtotal' => $subtotal,
            'discount' => $discount,
            'shipping_fee' => $shipping,
            'total' => $subtotal - $discount + $shipping,
            'free_shipping_from' => self::FREE_SHIPPING_FROM,
            'free_shipping_remaining' => max(0, self::FREE_SHIPPING_FROM - $subtotal),
        ];
    }
}
