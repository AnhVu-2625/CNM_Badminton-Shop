<?php

namespace App\Modules\Inventory\Models;

use App\Modules\Catalog\Models\ProductVariant;
use Illuminate\Database\Eloquent\Model;

class Inventory extends Model
{
    protected $fillable = ['variant_id', 'quantity', 'reserved_quantity', 'min_stock', 'max_stock', 'updated_by'];

    protected $casts = [
        'variant_id' => 'integer',
        'quantity' => 'integer',
        'reserved_quantity' => 'integer',
        'min_stock' => 'integer',
        'max_stock' => 'integer',
        'updated_by' => 'integer',
    ];

    public function variant()
    {
        return $this->belongsTo(ProductVariant::class, 'variant_id');
    }

    public function transactions()
    {
        return $this->hasMany(StockTransaction::class, 'inventory_id');
    }

    public function availableQuantity(): int
    {
        return max(0, (int) $this->quantity - (int) $this->reserved_quantity);
    }
}
