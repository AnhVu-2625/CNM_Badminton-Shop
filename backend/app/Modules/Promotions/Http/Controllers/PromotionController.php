<?php

namespace App\Modules\Promotions\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Promotions\Http\Requests\StorePromotionRequest;
use App\Modules\Promotions\Http\Requests\UpdatePromotionRequest;
use App\Modules\Promotions\Models\Coupon;
use App\Modules\Promotions\Models\Promotion;
use App\Modules\Promotions\Services\CouponCalculator;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class PromotionController extends Controller
{
    public function index(Request $request)
    {
        $isAdmin = $request->user()->hasPermission('manage_promotions');
        $now = now();

        $query = Promotion::with([
            'coupons' => function ($q) use ($isAdmin) {
                if (! $isAdmin) {
                    $q->where('is_active', true);
                }
                $q->orderBy('id');
            },
            'conditions',
        ])->orderByDesc('id');

        if (! $isAdmin) {
            // Staff can only view currently active & applicable promotions
            $query->where('is_active', true)
                ->where(fn ($q) => $q->whereNull('starts_at')->orWhere('starts_at', '<=', $now))
                ->where(fn ($q) => $q->whereNull('ends_at')->orWhere('ends_at', '>=', $now))
                ->whereHas('coupons', fn ($q) => $q->where('is_active', true));
        } else {
            if ($status = $request->query('status')) {
                if ($status === 'active') {
                    $query->where('is_active', true)
                        ->where(fn ($q) => $q->whereNull('ends_at')->orWhere('ends_at', '>=', $now));
                } elseif ($status === 'inactive') {
                    $query->where('is_active', false);
                } elseif ($status === 'expired') {
                    $query->whereNotNull('ends_at')->where('ends_at', '<', $now);
                }
            }
        }

        if ($search = trim((string) $request->query('q', ''))) {
            $lower = '%'.mb_strtolower($search).'%';
            $upper = '%'.strtoupper($search).'%';
            $query->where(function ($q) use ($lower, $upper) {
                $q->whereRaw('LOWER(name) LIKE ?', [$lower])
                    ->orWhereHas('coupons', fn ($c) => $c->where('code', 'like', $upper));
            });
        }

        return response()->json($query->paginate(min((int) $request->query('per_page', 15), 50)));
    }

    public function show(Request $request, $id)
    {
        $isAdmin = $request->user()->hasPermission('manage_promotions');
        $promo = Promotion::with(['coupons', 'conditions'])->findOrFail($id);

        if (! $isAdmin) {
            $now = now();
            $valid = $promo->is_active
                && (! $promo->starts_at || $promo->starts_at->lte($now))
                && (! $promo->ends_at || $promo->ends_at->gte($now));
            if (! $valid) {
                return response()->json(['message' => 'Bạn không có quyền xem khuyến mãi không còn hiệu lực.'], 403);
            }
            $promo->setRelation('coupons', $promo->coupons->where('is_active', true)->values());
        }

        return response()->json(['data' => $promo]);
    }

    public function store(StorePromotionRequest $request)
    {
        $this->ensurePromotionPermission($request);
        $data = $request->validated();

        $promo = DB::transaction(function () use ($data, $request) {
            $promo = Promotion::create([
                'name' => $data['name'],
                'type' => $data['type'],
                'value' => $data['value'],
                'starts_at' => $data['starts_at'] ?? null,
                'ends_at' => $data['ends_at'] ?? null,
                'is_active' => $data['is_active'] ?? true,
                'usage_limit' => $data['usage_limit'] ?? null,
                'per_user_limit' => $data['per_user_limit'] ?? null,
                'min_order_amount' => $data['min_order_amount'] ?? 0,
                'max_discount_amount' => $data['max_discount_amount'] ?? null,
                'description' => $data['description'] ?? null,
            ]);

            if (! empty($data['code'])) {
                $promo->coupons()->create([
                    'code' => strtoupper(trim($data['code'])),
                    'is_active' => $data['is_active'] ?? true,
                    'usage_limit' => $data['coupon_usage_limit'] ?? null,
                ]);
            }

            foreach ($data['coupons'] ?? [] as $c) {
                $promo->coupons()->create([
                    'code' => strtoupper(trim($c['code'])),
                    'is_active' => $c['is_active'] ?? true,
                    'usage_limit' => $c['usage_limit'] ?? null,
                ]);
            }

            foreach ($data['conditions'] ?? [] as $cond) {
                $promo->conditions()->create([
                    'condition_type' => $cond['condition_type'],
                    'condition_value' => $cond['condition_value'] ?? [],
                ]);
            }

            $this->writeAudit($request, 'promotion.created', Promotion::class, $promo->id, null, $promo->load(['coupons', 'conditions'])->toArray());

            return $promo;
        });

        return response()->json([
            'data' => $promo->load(['coupons', 'conditions']),
            'message' => 'Tạo chương trình khuyến mãi thành công.',
        ], 201);
    }

    public function update(UpdatePromotionRequest $request, $id)
    {
        $this->ensurePromotionPermission($request);
        $promo = Promotion::with(['coupons', 'conditions'])->findOrFail($id);
        $data = $request->validated();

        $nextType = $data['type'] ?? $promo->type;
        $nextValue = array_key_exists('value', $data) ? (float) $data['value'] : (float) $promo->value;
        if ($nextType === 'percent' && $nextValue > 100) {
            return response()->json([
                'message' => 'Giảm theo phần trăm không được vượt quá 100%.',
                'errors' => ['value' => ['Giảm theo phần trăm không được vượt quá 100%.']],
            ], 422);
        }

        DB::transaction(function () use ($promo, $data, $request) {
            $old = $promo->toArray();
            $fields = collect($data)->only([
                'name',
                'type',
                'value',
                'starts_at',
                'ends_at',
                'is_active',
                'usage_limit',
                'per_user_limit',
                'min_order_amount',
                'max_discount_amount',
                'description',
            ])->toArray();

            if (array_key_exists('min_order_amount', $fields) && $fields['min_order_amount'] === null) {
                $fields['min_order_amount'] = 0;
            }

            $promo->update($fields);

            if (array_key_exists('conditions', $data)) {
                $promo->conditions()->delete();
                foreach ($data['conditions'] ?? [] as $cond) {
                    $promo->conditions()->create([
                        'condition_type' => $cond['condition_type'],
                        'condition_value' => $cond['condition_value'] ?? [],
                    ]);
                }
            }

            $this->writeAudit($request, 'promotion.updated', Promotion::class, $promo->id, $old, $promo->fresh(['coupons', 'conditions'])->toArray());
        });

        return response()->json([
            'data' => $promo->fresh(['coupons', 'conditions']),
            'message' => 'Cập nhật khuyến mãi thành công.',
        ]);
    }

    public function toggleStatus(Request $request, $id)
    {
        $this->ensurePromotionPermission($request);
        $promo = Promotion::findOrFail($id);
        $data = $request->validate(['is_active' => 'sometimes|boolean']);

        $old = ['is_active' => $promo->is_active];
        $next = array_key_exists('is_active', $data) ? (bool) $data['is_active'] : ! $promo->is_active;

        $promo->update(['is_active' => $next]);
        $this->writeAudit($request, $next ? 'promotion.activated' : 'promotion.paused', Promotion::class, $promo->id, $old, ['is_active' => $next]);

        return response()->json([
            'data' => $promo->fresh(['coupons', 'conditions']),
            'message' => $next ? 'Đã kích hoạt khuyến mãi.' : 'Đã tạm dừng khuyến mãi.',
        ]);
    }

    public function storeCoupon(Request $request, $id)
    {
        $this->ensurePromotionPermission($request);
        $promo = Promotion::findOrFail($id);

        if ($request->has('code') && is_string($request->input('code'))) {
            $request->merge(['code' => strtoupper(trim($request->input('code')))]);
        }

        $data = $request->validate([
            'code' => 'required|string|max:50|alpha_dash|unique:coupons,code',
            'is_active' => 'sometimes|boolean',
            'usage_limit' => 'nullable|integer|min:1',
        ]);

        $coupon = $promo->coupons()->create([
            'code' => $data['code'],
            'is_active' => $data['is_active'] ?? true,
            'usage_limit' => $data['usage_limit'] ?? null,
        ]);

        $this->writeAudit($request, 'coupon.created', Coupon::class, $coupon->id, null, $coupon->toArray());

        return response()->json([
            'data' => $coupon,
            'message' => 'Thêm mã giảm giá thành công.',
        ], 201);
    }

    public function toggleCouponStatus(Request $request, $couponId)
    {
        $this->ensurePromotionPermission($request);
        $coupon = Coupon::findOrFail($couponId);
        $data = $request->validate(['is_active' => 'sometimes|boolean']);

        $old = ['is_active' => $coupon->is_active];
        $next = array_key_exists('is_active', $data) ? (bool) $data['is_active'] : ! $coupon->is_active;

        $coupon->update(['is_active' => $next]);
        $this->writeAudit($request, $next ? 'coupon.activated' : 'coupon.paused', Coupon::class, $coupon->id, $old, ['is_active' => $next]);

        return response()->json([
            'data' => $coupon,
            'message' => $next ? 'Đã kích hoạt mã giảm giá.' : 'Đã tạm dừng mã giảm giá.',
        ]);
    }

    public function validateCoupon(Request $request, CouponCalculator $calculator)
    {
        $data = $request->validate([
            'code' => 'required|string|max:50',
            'subtotal' => 'required|numeric|min:0',
            'items' => 'nullable|array',
            'items.*.variant_id' => 'nullable|integer',
            'items.*.product_id' => 'nullable|integer',
            'items.*.quantity' => 'nullable|integer|min:1',
        ]);

        $result = $calculator->evaluate(
            $data['code'],
            (float) $data['subtotal'],
            $request->user()?->id,
            $data['items'] ?? []
        );

        if (! $result['valid']) {
            return response()->json([
                'valid' => false,
                'message' => $result['reason'],
                'discount_amount' => 0,
                'final_subtotal' => $result['final_subtotal'],
            ], 422);
        }

        return response()->json([
            'valid' => true,
            'message' => 'Áp dụng mã giảm giá thành công.',
            'code' => $result['code'],
            'discount_amount' => $result['discount'],
            'final_subtotal' => $result['final_subtotal'],
            'promotion' => [
                'id' => $result['promotion']->id,
                'name' => $result['promotion']->name,
                'type' => $result['promotion']->type,
                'value' => $result['promotion']->value,
            ],
        ]);
    }

    private function ensurePromotionPermission(Request $request): void
    {
        if (! $request->user()?->hasPermission('manage_promotions')) {
            abort(403, 'Bạn chưa được cấp quyền quản lý khuyến mãi.');
        }
    }

    private function writeAudit(Request $request, string $action, string $type, ?int $id, ?array $old, ?array $new): void
    {
        DB::table('audit_logs')->insert([
            'user_id' => $request->user()?->id,
            'action' => $action,
            'auditable_type' => $type,
            'auditable_id' => $id,
            'old_values' => $old ? json_encode($old) : null,
            'new_values' => $new ? json_encode($new) : null,
            'ip' => $request->ip(),
            'user_agent' => $request->userAgent(),
            'created_at' => now(),
        ]);
    }
}
