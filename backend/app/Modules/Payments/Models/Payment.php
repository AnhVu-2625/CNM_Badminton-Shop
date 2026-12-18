<?php

namespace App\Modules\Payments\Models;

use App\Modules\Orders\Models\Order;
use Illuminate\Database\Eloquent\Model;

class Payment extends Model
{
    protected $fillable = ['order_id', 'provider', 'provider_session_id', 'provider_payment_intent_id', 'amount', 'currency', 'status', 'paid_at', 'payload'];

    protected $casts = ['payload' => 'array', 'paid_at' => 'datetime', 'amount' => 'decimal:2'];

    public function order()
    {
        return $this->belongsTo(Order::class);
    }
}
