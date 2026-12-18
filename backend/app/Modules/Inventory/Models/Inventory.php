<?php

namespace App\Modules\Inventory\Models;

use App\Modules\Catalog\Models\ProductVariant;
use Illuminate\Database\Eloquent\Model;

class Inventory extends Model
{
    protected $fillable = ['variant_id', 'quantity', 'reserved_quantity', 'min_stock', 'max_stock', 'updated_by'];

    public function variant()
    {
        return $this->belongsTo(ProductVariant::class, 'variant_id');
    }
}
