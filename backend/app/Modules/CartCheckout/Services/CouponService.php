<?php

namespace App\Modules\CartCheckout\Services;

use App\Modules\CartCheckout\Exceptions\CartException;
use App\Modules\Promotions\Models\Coupon;
use App\Modules\Promotions\Models\Promotion;
use App\Modules\Promotions\Services\CouponCalculator;

/**
 * Explains why a code is refused and counts its uses. The discount amount itself always comes from
 * M08's CouponCalculator, so there is one formula.
 */
class CouponService
{
    public function __construct(private CouponCalculator $calculator, private PricingService $pricing) {}

    /** @return array{code: string, discount: int, coupon: Coupon} */
    public function evaluate(string $code, int $subtotal, bool $lock = false): array
    {
        $coupon = Coupon::whereRaw('upper(code) = ?', [mb_strtoupper(trim($code))])
            ->when($lock, fn ($query) => $query->lockForUpdate())->first();
        $promotion = $coupon
            ? Promotion::whereKey($coupon->promotion_id)->when($lock, fn ($query) => $query->lockForUpdate())->first()
            : null;

        $refusal = match (true) {
            ! $promotion => 'Mã giảm giá không tồn tại.',
            ! $coupon->is_active || ! $promotion->is_active => 'Mã giảm giá đang tạm dừng.',
            (bool) $promotion->starts_at?->isFuture() => 'Mã giảm giá chưa đến ngày áp dụng.',
            (bool) $promotion->ends_at?->isPast() => 'Mã giảm giá đã hết hạn.',
            $this->isUsedUp($coupon) || $this->isUsedUp($promotion) => 'Mã giảm giá đã hết lượt sử dụng.',
            $subtotal < (float) $promotion->min_order_amount => 'Mã áp dụng cho đơn từ '
                .number_format((float) $promotion->min_order_amount, 0, ',', '.').'₫.',
            default => null,
        };
        $discount = $refusal ? 0 : $this->pricing->vnd($this->calculator->discountFor($coupon->code, $subtotal));
        if (! $refusal && $discount <= 0) {
            $refusal = 'Mã giảm giá không áp dụng được cho đơn này.';
        }
        if ($refusal) {
            throw new CartException('COUPON_INVALID', $refusal);
        }

        return ['code' => $coupon->code, 'discount' => $discount, 'coupon' => $coupon];
    }

    /** Call inside the checkout transaction, on the coupon returned by evaluate(lock: true). */
    public function consume(Coupon $coupon): void
    {
        $coupon->increment('used_count');
        Promotion::whereKey($coupon->promotion_id)->increment('used_count');
    }

    public function release(?string $code): void
    {
        $coupon = $code ? Coupon::where('code', $code)->lockForUpdate()->first() : null;
        if ($coupon) {
            Coupon::whereKey($coupon->id)->where('used_count', '>', 0)->decrement('used_count');
            Promotion::whereKey($coupon->promotion_id)->where('used_count', '>', 0)->decrement('used_count');
        }
    }

    private function isUsedUp(Coupon|Promotion $source): bool
    {
        return $source->usage_limit !== null && $source->used_count >= $source->usage_limit;
    }
}
