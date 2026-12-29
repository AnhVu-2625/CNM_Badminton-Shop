<?php

namespace App\Modules\Promotions\Services;

use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Orders\Models\Order;
use App\Modules\Promotions\Models\Coupon;
use App\Modules\Promotions\Models\CouponUsage;
use App\Modules\Promotions\Models\Promotion;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class CouponCalculator
{
    /**
     * Backward-compatible helper returning only the calculated discount amount.
     */
    public function discountFor(?string $code, float $subtotal, ?int $userId = null, array $items = []): float
    {
        $result = $this->evaluate($code, $subtotal, $userId, $items);

        return $result['valid'] ? (float) $result['discount'] : 0.0;
    }

    /**
     * Validate a coupon code and compute server-side discount details.
     *
     * @param  array<int, array{variant_id?: int, product_id?: int, quantity?: int}>  $items
     * @return array{
     *   valid: bool,
     *   discount: float,
     *   final_subtotal: float,
     *   reason: ?string,
     *   code: ?string,
     *   coupon: ?Coupon,
     *   promotion: ?Promotion
     * }
     */
    public function evaluate(?string $code, float $subtotal, ?int $userId = null, array $items = [], bool $lock = false, ?int $excludeOrderId = null): array
    {
        $normalized = strtoupper(trim((string) $code));
        $subtotal = max(0.0, round($subtotal, 0));

        if ($normalized === '') {
            return $this->fail($subtotal, 'Vui lòng nhập mã giảm giá.');
        }

        $query = Coupon::with(['promotion.conditions'])->where('code', $normalized);
        if ($lock) {
            $query->lockForUpdate();
        }
        $coupon = $query->first();

        if (! $coupon) {
            return $this->fail($subtotal, 'Mã giảm giá không tồn tại.', $normalized);
        }

        $promoQuery = Promotion::with('conditions')->whereKey($coupon->promotion_id);
        if ($lock) {
            $promoQuery->lockForUpdate();
        }
        $promo = $promoQuery->first();

        if (! $coupon->is_active || ! $promo || ! $promo->is_active) {
            return $this->fail($subtotal, 'Mã giảm giá đang tạm dừng hoặc không khả dụng.', $normalized, $coupon, $promo);
        }

        if ($promo->starts_at && $promo->starts_at->isFuture()) {
            return $this->fail($subtotal, 'Mã giảm giá chưa đến thời gian áp dụng.', $normalized, $coupon, $promo);
        }

        if ($promo->ends_at && $promo->ends_at->isPast()) {
            return $this->fail($subtotal, 'Mã giảm giá đã hết hạn.', $normalized, $coupon, $promo);
        }

        if ($subtotal <= 0) {
            return $this->fail($subtotal, 'Giá trị đơn hàng phải lớn hơn 0.', $normalized, $coupon, $promo);
        }

        if ($subtotal < (float) $promo->min_order_amount) {
            $minFormatted = number_format((float) $promo->min_order_amount, 0, ',', '.');

            return $this->fail(
                $subtotal,
                "Đơn hàng chưa đạt mức tối thiểu {$minFormatted} đ.",
                $normalized,
                $coupon,
                $promo
            );
        }

        if ($coupon->usage_limit !== null && $coupon->used_count >= $coupon->usage_limit) {
            return $this->fail($subtotal, 'Mã giảm giá đã hết lượt sử dụng.', $normalized, $coupon, $promo);
        }

        if ($promo->usage_limit !== null && $promo->used_count >= $promo->usage_limit) {
            return $this->fail($subtotal, 'Chương trình khuyến mãi đã hết lượt sử dụng.', $normalized, $coupon, $promo);
        }

        if ($promo->per_user_limit !== null && $userId !== null) {
            $userUsed = CouponUsage::where('promotion_id', $promo->id)
                ->where('user_id', $userId)
                ->where('status', '!=', 'released')
                ->count();
            if ($userUsed >= $promo->per_user_limit) {
                return $this->fail($subtotal, 'Bạn đã sử dụng hết số lượt cho phép của mã này.', $normalized, $coupon, $promo);
            }
        }

        $conditionError = $this->checkConditions($promo, $userId, $items, $excludeOrderId);
        if ($conditionError !== null) {
            return $this->fail($subtotal, $conditionError, $normalized, $coupon, $promo);
        }

        $discount = $promo->type === 'percent'
            ? round($subtotal * ((float) $promo->value / 100), 0)
            : round((float) $promo->value, 0);

        if ($promo->type === 'percent' && $promo->max_discount_amount !== null) {
            $discount = min($discount, round((float) $promo->max_discount_amount, 0));
        }

        $discount = max(0.0, min($discount, $subtotal));

        return [
            'valid' => true,
            'discount' => $discount,
            'final_subtotal' => max(0.0, $subtotal - $discount),
            'reason' => null,
            'code' => $normalized,
            'coupon' => $coupon,
            'promotion' => $promo,
        ];
    }

    /**
     * Reserve coupon usage atomically for a newly created order inside a DB transaction.
     *
     * @param  array<int, array{variant_id?: int, product_id?: int, quantity?: int}>  $items
     *
     * @throws ValidationException
     */
    public function reserveForOrder(string $code, Order $order, float $subtotal, ?int $userId = null, array $items = []): CouponUsage
    {
        return DB::transaction(function () use ($code, $order, $subtotal, $userId, $items) {
            $evaluation = $this->evaluate($code, $subtotal, $userId ?? $order->user_id, $items, true, $order->id);
            if (! $evaluation['valid'] || ! $evaluation['coupon'] || ! $evaluation['promotion']) {
                throw ValidationException::withMessages([
                    'coupon_code' => [$evaluation['reason'] ?? 'Mã giảm giá không hợp lệ.'],
                ]);
            }

            /** @var Coupon $coupon */
            $coupon = $evaluation['coupon'];
            /** @var Promotion $promo */
            $promo = $evaluation['promotion'];

            $existing = CouponUsage::where('coupon_id', $coupon->id)
                ->where('order_id', $order->id)
                ->lockForUpdate()
                ->first();

            if ($existing) {
                if ($existing->status === 'released') {
                    $existing->update([
                        'status' => 'reserved',
                        'discount_amount' => $evaluation['discount'],
                    ]);
                    $coupon->increment('used_count');
                    $promo->increment('used_count');
                }

                return $existing;
            }

            $usage = CouponUsage::create([
                'coupon_id' => $coupon->id,
                'promotion_id' => $promo->id,
                'order_id' => $order->id,
                'user_id' => $userId ?? $order->user_id,
                'discount_amount' => $evaluation['discount'],
                'status' => 'reserved',
            ]);

            $coupon->increment('used_count');
            $promo->increment('used_count');

            return $usage;
        });
    }

    /**
     * Release reserved/applied coupon usage idempotently when an order is cancelled or expired.
     */
    public function releaseForOrder(Order $order): bool
    {
        return DB::transaction(function () use ($order) {
            $usages = CouponUsage::where('order_id', $order->id)
                ->where('status', '!=', 'released')
                ->lockForUpdate()
                ->get();

            if ($usages->isEmpty()) {
                return false;
            }

            foreach ($usages as $usage) {
                $coupon = Coupon::whereKey($usage->coupon_id)->lockForUpdate()->first();
                $promo = Promotion::whereKey($usage->promotion_id)->lockForUpdate()->first();

                $usage->update(['status' => 'released']);

                if ($coupon && $coupon->used_count > 0) {
                    $coupon->decrement('used_count');
                }
                if ($promo && $promo->used_count > 0) {
                    $promo->decrement('used_count');
                }
            }

            return true;
        });
    }

    private function checkConditions(Promotion $promo, ?int $userId, array $items, ?int $excludeOrderId = null): ?string
    {
        $conditions = $promo->conditions;
        if ($conditions->isEmpty()) {
            return null;
        }

        foreach ($conditions as $condition) {
            $val = $condition->condition_value ?? [];
            switch ($condition->condition_type) {
                case 'min_quantity':
                    $minQty = (int) ($val['min_quantity'] ?? $val['value'] ?? 0);
                    if ($minQty > 0 && $items !== []) {
                        $totalQty = array_sum(array_map(fn ($i) => (int) ($i['quantity'] ?? 0), $items));
                        if ($totalQty < $minQty) {
                            return "Đơn hàng cần tối thiểu {$minQty} sản phẩm để áp dụng mã.";
                        }
                    }
                    break;

                case 'first_order_only':
                    $enabled = (bool) ($val['enabled'] ?? true);
                    if ($enabled && $userId !== null) {
                        $hasPrior = Order::where('user_id', $userId)
                            ->where('status', '!=', 'cancelled')
                            ->when($excludeOrderId, fn ($query) => $query->where('id', '!=', $excludeOrderId))
                            ->exists();
                        if ($hasPrior) {
                            return 'Mã này chỉ áp dụng cho đơn hàng đầu tiên.';
                        }
                    }
                    break;

                case 'category_ids':
                case 'brand_ids':
                case 'product_ids':
                    $allowedIds = array_map('intval', (array) ($val['ids'] ?? []));
                    if ($allowedIds !== [] && $items !== []) {
                        if (! $this->itemsMatchScope($condition->condition_type, $allowedIds, $items)) {
                            return 'Mã giảm giá không áp dụng cho sản phẩm trong giỏ hàng.';
                        }
                    }
                    break;
            }
        }

        return null;
    }

    private function itemsMatchScope(string $type, array $allowedIds, array $items): bool
    {
        $variantIds = array_values(array_filter(array_map(fn ($i) => $i['variant_id'] ?? null, $items)));
        $productIds = array_values(array_filter(array_map(fn ($i) => $i['product_id'] ?? null, $items)));

        if ($type === 'product_ids' && $productIds !== []) {
            if (array_intersect($productIds, $allowedIds) !== []) {
                return true;
            }
        }

        if ($variantIds === [] && $productIds === []) {
            return false;
        }

        $variants = ProductVariant::with('product:id,category_id,brand_id')
            ->whereIn('id', $variantIds)
            ->get();

        foreach ($variants as $v) {
            if ($type === 'product_ids' && in_array((int) $v->product_id, $allowedIds, true)) {
                return true;
            }
            if ($type === 'category_ids' && in_array((int) ($v->product?->category_id ?? 0), $allowedIds, true)) {
                return true;
            }
            if ($type === 'brand_ids' && in_array((int) ($v->product?->brand_id ?? 0), $allowedIds, true)) {
                return true;
            }
        }

        return false;
    }

    private function fail(
        float $subtotal,
        string $reason,
        ?string $code = null,
        ?Coupon $coupon = null,
        ?Promotion $promotion = null
    ): array {
        return [
            'valid' => false,
            'discount' => 0.0,
            'final_subtotal' => $subtotal,
            'reason' => $reason,
            'code' => $code,
            'coupon' => $coupon,
            'promotion' => $promotion,
        ];
    }
}
