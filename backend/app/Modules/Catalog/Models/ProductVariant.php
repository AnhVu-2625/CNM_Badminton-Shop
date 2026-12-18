<?php

namespace App\Modules\Catalog\Models;

use App\Modules\Inventory\Models\Inventory;
use App\Modules\Inventory\Models\StockTransaction;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class ProductVariant extends Model
{
    use SoftDeletes;

    protected $fillable = ['product_id', 'sku', 'name', 'color', 'size', 'weight_grams', 'grip_size', 'price', 'compare_at_price', 'is_active'];

    protected $casts = ['is_active' => 'bool', 'price' => 'decimal:2', 'compare_at_price' => 'decimal:2'];

    public function product()
    {
        return $this->belongsTo(Product::class);
    }

    public function inventory()
    {
        return $this->hasOne(Inventory::class, 'variant_id');
    }

    public function stockTransactions()
    {
        return $this->hasMany(StockTransaction::class, 'variant_id');
    }
}
