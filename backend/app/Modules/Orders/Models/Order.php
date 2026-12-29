<?php

namespace App\Modules\Orders\Models;

use App\Modules\Authentication\Models\User;
use App\Modules\Payments\Models\Payment;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Order extends Model
{
    use SoftDeletes;

    protected $fillable = ['code', 'user_id', 'customer_name', 'customer_email', 'customer_phone', 'shipping_address', 'billing_address', 'status', 'payment_status', 'payment_method', 'subtotal', 'discount_amount', 'shipping_fee', 'total', 'coupon_code', 'note', 'source', 'placed_at', 'confirmed_at', 'cancelled_at'];

    protected $casts = ['shipping_address' => 'array', 'billing_address' => 'array', 'subtotal' => 'decimal:2', 'discount_amount' => 'decimal:2', 'shipping_fee' => 'decimal:2', 'total' => 'decimal:2', 'placed_at' => 'datetime', 'confirmed_at' => 'datetime', 'cancelled_at' => 'datetime'];

    public function stringReminder()
    {
        return $this->hasOne(\App\Modules\BadmintonUtilities\Models\StringReminder::class);
    }

    public function items()
    {
        return $this->hasMany(OrderItem::class);
    }

    public function payments()
    {
        return $this->hasMany(Payment::class);
    }

    public function shipment()
    {
        return $this->hasOne(Shipment::class);
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }
}
