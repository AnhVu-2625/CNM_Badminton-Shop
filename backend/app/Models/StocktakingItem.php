<?php

namespace App\Models;

use App\Modules\Catalog\Models\ProductVariant;

use Illuminate\Database\Eloquent\Model;

class StocktakingItem extends Model
{
    protected $fillable = ['stocktaking_id','variant_id','system_qty','counted_qty','difference','note'];
    public function stocktaking() { return $this->belongsTo(Stocktaking::class); }
    public function variant() { return $this->belongsTo(ProductVariant::class, 'variant_id'); }
}
