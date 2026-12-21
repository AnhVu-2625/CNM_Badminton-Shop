<?php

namespace App\Modules\CartCheckout\Models;

use App\Modules\Orders\Models\Order;
use Illuminate\Database\Eloquent\Model;

class CheckoutAttempt extends Model
{
    protected $fillable = ['user_id', 'idempotency_key', 'order_id'];

    public function order()
    {
        return $this->belongsTo(Order::class);
    }
}
