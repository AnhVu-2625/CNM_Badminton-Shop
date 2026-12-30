<?php

namespace App\Modules\CartCheckout\Services;

use App\Modules\Authentication\Models\User;
use App\Modules\CartCheckout\Exceptions\CartException;
use App\Modules\Orders\Models\Order;
use App\Modules\Promotions\Models\Coupon;
use App\Modules\Promotions\Models\Promotion;
use App\Modules\Promotions\Services\CouponCalculator;
use Illuminate\Database\Eloquent\Builder;

/**
 * Explains why a code is refused and counts its uses. The discount amount itself always comes from
 * M08's CouponCalculator, so there is one formula.
 */
class CouponService
{
    /** promotion_conditions.condition_type of a promotion reserved for customers without any order. */
    public const NEW_CUSTOMER = 'new_customer';

    /** Marks a code the shop hands out itself: it works, but is never suggested to anyone. */
    public const UNLISTED = 'unlisted';

    private const MAX_OFFERS = 20;

    public function __construct(private CouponCalculator $calculator, private PricingService $pricing) {}

    /** @return array{code: string, discount: int, coupon: Coupon} */
    public function evaluate(string $code, int $subtotal, User $user, bool $lock = false, array $items = []): array
    {
        $coupon = Coupon::whereRaw('upper(code) = ?', [mb_strtoupper(trim($code))])
            ->when($lock, fn ($query) => $query->lockForUpdate())->first();
        $promotion = $coupon
            ? Promotion::whereKey($coupon->promotion_id)->when($lock, fn ($query) => $query->lockForUpdate())->first()
            : null;

        if ($refusal = $this->refusal($coupon, $promotion, $subtotal, $user)) {
            throw new CartException('COUPON_INVALID', $refusal);
        }
        $discount = $this->pricing->vnd($this->calculator->discountFor($coupon->code, $subtotal, $user->id, $items));
        if ($discount <= 0) {
            throw new CartException('COUPON_INVALID', 'Mã giảm giá không áp dụng được cho đơn này.');
        }

        return ['code' => $coupon->code, 'discount' => $discount, 'coupon' => $coupon];
    }

    /**
     * Codes worth showing to this customer: usable now (best first), then those a bigger order unlocks,
     * then golden hours still to come. Codes they can never use, like one already spent, are left out.
     */
    public function offers(int $subtotal, User $user): array
    {
        return Coupon::with('promotion.conditions')->where('is_active', true)
            ->whereHas('promotion', fn ($query) => $query->where('is_active', true)
                ->whereDoesntHave('conditions', fn ($condition) => $condition->where('condition_type', self::UNLISTED)))
            ->orderByDesc('id')->limit(self::MAX_OFFERS)->get()
            ->reject(fn (Coupon $coupon) => $this->unavailable($coupon, $coupon->promotion, $user) !== null)
            ->map(fn (Coupon $coupon) => $this->offer($coupon, $subtotal))
            ->sortBy(fn (array $offer) => [
                array_search($offer['state'], ['ready', 'locked', 'upcoming']),
                $offer['state'] === 'locked' ? $offer['missing'] : -$offer['discount'],
            ])->values()->all();
    }

    private function offer(Coupon $coupon, int $subtotal): array
    {
        $promotion = $coupon->promotion;
        $window = GoldenHour::of($promotion);
        $minimum = $this->pricing->vnd($promotion->min_order_amount);
        $missing = max(0, $minimum - $subtotal);

        return [
            'code' => $coupon->code,
            'name' => $promotion->name,
            'state' => match (true) {
                $window && ! $window->isOpen() => 'upcoming',
                $missing > 0 => 'locked',
                default => 'ready',
            },
            'percent' => $promotion->type === 'percent' ? (float) $promotion->value : null,
            // What it takes off this order, or off the smallest order that qualifies.
            'discount' => $this->pricing->vnd($this->calculator->discountFor($coupon->code, max($subtotal, $minimum))),
            'min_order' => $minimum,
            'missing' => $missing,
            'golden_hour' => $window?->toArray(),
        ];
    }

    /** Why this customer cannot use the code for this order, or null when they can. */
    private function refusal(?Coupon $coupon, ?Promotion $promotion, int $subtotal, User $user): ?string
    {
        if ($reason = $this->unavailable($coupon, $promotion, $user)) {
            return $reason;
        }
        $window = GoldenHour::of($promotion);

        return match (true) {
            $window && ! $window->isOpen() => "Mã chỉ dùng trong giờ vàng {$window->hours}. Lượt tới mở lúc {$window->startText()}.",
            $subtotal < (float) $promotion->min_order_amount => 'Mã áp dụng cho đơn từ '
                .number_format((float) $promotion->min_order_amount, 0, ',', '.').'₫.',
            default => null,
        };
    }

    /** Reasons that neither a bigger order nor waiting for the golden hour can change. */
    private function unavailable(?Coupon $coupon, ?Promotion $promotion, User $user): ?string
    {
        return match (true) {
            ! $promotion => 'Mã giảm giá không tồn tại.',
            ! $coupon->is_active || ! $promotion->is_active => 'Mã giảm giá đang tạm dừng.',
            (bool) $promotion->starts_at?->isFuture() => 'Mã giảm giá chưa đến ngày áp dụng.',
            (bool) $promotion->ends_at?->isPast() => 'Mã giảm giá đã hết hạn.',
            $this->isUsedUp($coupon) || $this->isUsedUp($promotion) => 'Mã giảm giá đã hết lượt sử dụng.',
            $this->hasUsed($user, $coupon, $promotion) => GoldenHour::of($promotion)
                ? 'Bạn đã dùng mã này trong giờ vàng hôm nay. Mỗi khung giờ chỉ được dùng một lần.'
                : 'Bạn đã dùng mã này rồi. Mỗi tài khoản chỉ được dùng một lần.',
            $promotion->conditions()->where('condition_type', self::NEW_CUSTOMER)->exists()
                && $this->ordersOf($user)->exists() => 'Mã này chỉ dành cho khách mới, chưa có đơn hàng nào.',
            default => null,
        };
    }

    /** Once per account, or once in each golden hour. */
    private function hasUsed(User $user, Coupon $coupon, Promotion $promotion): bool
    {
        $window = GoldenHour::of($promotion);

        return $this->ordersOf($user)->where('coupon_code', $coupon->code)
            ->when($window, fn ($query) => $query->where('placed_at', '>=', $window->start->utc()))
            ->exists();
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

    /** Cancelled orders do not count: their coupon use was given back. */
    private function ordersOf(User $user): Builder
    {
        return Order::withTrashed()->where('user_id', $user->id)->where('status', '!=', 'cancelled');
    }

    private function isUsedUp(Coupon|Promotion $source): bool
    {
        return $source->usage_limit !== null && $source->used_count >= $source->usage_limit;
    }
}
