<?php

namespace App\Modules\Promotions\Models;

use Illuminate\Database\Eloquent\Model;

class Coupon extends Model
{
    protected $fillable = ['promotion_id', 'code', 'is_active', 'usage_limit', 'used_count'];

    protected $casts = ['is_active' => 'bool'];

    public function promotion()
    {
        return $this->belongsTo(Promotion::class);
    }
}
