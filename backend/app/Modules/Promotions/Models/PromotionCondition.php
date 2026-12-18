<?php

namespace App\Modules\Promotions\Models;

use Illuminate\Database\Eloquent\Model;

class PromotionCondition extends Model
{
    protected $fillable = ['promotion_id', 'condition_type', 'condition_value'];

    protected $casts = ['condition_value' => 'array'];

    public function promotion()
    {
        return $this->belongsTo(Promotion::class);
    }
}
