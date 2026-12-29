<?php

namespace App\Modules\CartCheckout\Models;

use App\Modules\Catalog\Models\ProductVariant;
use Illuminate\Database\Eloquent\Model;

class CartItem extends Model
{
    protected $fillable = ['cart_id', 'variant_id', 'quantity', 'unit_price', 'service_key', 'stringing'];

    protected $casts = ['stringing' => 'array', 'unit_price' => 'decimal:2'];

    public function cart()
    {
        return $this->belongsTo(Cart::class);
    }

    public function variant()
    {
        // Keep showing lines whose variant was removed, so the customer can see why and delete them.
        return $this->belongsTo(ProductVariant::class, 'variant_id')->withTrashed();
    }
}
