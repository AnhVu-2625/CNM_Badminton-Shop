<?php

namespace App\Modules\Inventory\Models;

use App\Modules\Catalog\Models\ProductVariant;
use Illuminate\Database\Eloquent\Model;

class StockTransaction extends Model
{
    public $timestamps = false;

    protected $fillable = ['variant_id', 'inventory_id', 'type', 'quantity', 'reference_type', 'reference_id', 'note', 'performed_by', 'created_at'];

    protected $casts = ['created_at' => 'datetime'];

    public function variant()
    {
        return $this->belongsTo(ProductVariant::class, 'variant_id');
    }
}
