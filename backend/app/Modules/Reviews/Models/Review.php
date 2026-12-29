<?php

namespace App\Modules\Reviews\Models;

use App\Modules\Authentication\Models\User;
use App\Modules\Catalog\Models\Product;
use App\Modules\Orders\Models\OrderItem;
use Illuminate\Database\Eloquent\Model;

class Review extends Model
{
    public const STATUSES = ['pending', 'approved', 'hidden'];

    protected $fillable = ['user_id', 'product_id', 'order_item_id', 'rating', 'content', 'images', 'status'];

    protected $casts = [
        'rating' => 'integer',
        'images' => 'array',
    ];

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function product()
    {
        return $this->belongsTo(Product::class);
    }

    public function orderItem()
    {
        return $this->belongsTo(OrderItem::class);
    }

    public function scopeApproved($query)
    {
        return $query->where('status', 'approved');
    }
}
