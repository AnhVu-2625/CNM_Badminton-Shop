<?php

namespace App\Modules\Promotions\Models;

use Illuminate\Database\Eloquent\Model;

class Promotion extends Model
{
    protected $fillable = ['name', 'type', 'value', 'starts_at', 'ends_at', 'is_active', 'usage_limit', 'used_count', 'min_order_amount', 'description'];

    protected $casts = ['starts_at' => 'datetime', 'ends_at' => 'datetime', 'is_active' => 'bool', 'value' => 'decimal:2', 'min_order_amount' => 'decimal:2'];

    public function coupons()
    {
        return $this->hasMany(Coupon::class);
    }

    public function conditions()
    {
        return $this->hasMany(PromotionCondition::class);
    }
}
