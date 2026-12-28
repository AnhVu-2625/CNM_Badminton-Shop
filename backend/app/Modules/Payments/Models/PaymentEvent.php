<?php

namespace App\Modules\Payments\Models;

use App\Modules\Authentication\Models\User;
use App\Modules\Orders\Models\Order;
use Illuminate\Database\Eloquent\Model;

class PaymentEvent extends Model
{
    public $timestamps = false;

    protected $fillable = [
        'payment_id',
        'order_id',
        'provider',
        'external_event_id',
        'event_type',
        'status',
        'amount',
        'currency',
        'actor_id',
        'note',
        'payload',
        'created_at',
    ];

    protected $casts = [
        'amount' => 'decimal:2',
        'payload' => 'array',
        'created_at' => 'datetime',
    ];

    public function payment()
    {
        return $this->belongsTo(Payment::class);
    }

    public function order()
    {
        return $this->belongsTo(Order::class);
    }

    public function actor()
    {
        return $this->belongsTo(User::class, 'actor_id');
    }
}
