<?php

namespace App\Modules\Inventory\Models;

use App\Modules\Catalog\Models\ProductVariant;
use Illuminate\Database\Eloquent\Model;

class StocktakingItem extends Model
{
    protected $table = 'stocktaking_items';

    protected $fillable = ['stocktaking_id', 'variant_id', 'system_qty', 'counted_qty', 'difference', 'note'];

    protected $casts = [
        'system_qty' => 'integer',
        'counted_qty' => 'integer',
        'difference' => 'integer',
    ];

    public function stocktaking()
    {
        return $this->belongsTo(Stocktaking::class, 'stocktaking_id');
    }

    public function variant()
    {
        return $this->belongsTo(ProductVariant::class, 'variant_id');
    }
}
