<?php

namespace App\Modules\CartCheckout\Models;

use App\Modules\Catalog\Models\ProductVariant;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

class CartItem extends Model
{
    protected $fillable = ['cart_id', 'variant_id', 'quantity', 'unit_price', 'stringing', 'service_key'];

    protected $casts = ['unit_price' => 'decimal:2', 'stringing' => 'array'];

    /** Only these variants, or every line when no choice was made. */
    public function scopeChosen(Builder $query, ?array $variantIds): void
    {
        $query->when($variantIds !== null, fn (Builder $lines) => $lines->whereIn('variant_id', $variantIds));
    }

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
