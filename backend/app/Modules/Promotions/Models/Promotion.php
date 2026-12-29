<?php

namespace App\Modules\Promotions\Models;

use Illuminate\Database\Eloquent\Model;

class Promotion extends Model
{
    protected $fillable = [
        'name',
        'type',
        'value',
        'starts_at',
        'ends_at',
        'is_active',
        'usage_limit',
        'per_user_limit',
        'used_count',
        'min_order_amount',
        'max_discount_amount',
        'description',
    ];

    protected $casts = [
        'starts_at' => 'datetime',
        'ends_at' => 'datetime',
        'is_active' => 'bool',
        'value' => 'decimal:2',
        'min_order_amount' => 'decimal:2',
        'max_discount_amount' => 'decimal:2',
        'usage_limit' => 'integer',
        'per_user_limit' => 'integer',
        'used_count' => 'integer',
    ];

    public function coupons()
    {
        return $this->hasMany(Coupon::class);
    }

    public function conditions()
    {
        return $this->hasMany(PromotionCondition::class);
    }

    public function usages()
    {
        return $this->hasMany(CouponUsage::class);
    }
}
