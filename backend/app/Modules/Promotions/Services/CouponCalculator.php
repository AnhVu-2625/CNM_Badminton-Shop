<?php

namespace App\Modules\Promotions\Services;

use App\Modules\Promotions\Models\Coupon;

class CouponCalculator
{
    public function discountFor(?string $code, float $subtotal): float
    {
        if (! $code) {
            return 0;
        }
        $coupon = Coupon::with('promotion')->where('code', $code)->where('is_active', true)->first();
        $promo = $coupon?->promotion;
        if (! $promo || ! $promo->is_active) {
            return 0;
        }
        if ($promo->starts_at && $promo->starts_at->isFuture()) {
            return 0;
        }
        if ($promo->ends_at && $promo->ends_at->isPast()) {
            return 0;
        }
        if ($subtotal < (float) $promo->min_order_amount) {
            return 0;
        }
        $discount = $promo->type === 'percent' ? $subtotal * ((float) $promo->value / 100) : (float) $promo->value;

        return min($discount, $subtotal);
    }
}
