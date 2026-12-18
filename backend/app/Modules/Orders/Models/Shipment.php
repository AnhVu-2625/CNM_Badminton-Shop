<?php

namespace App\Modules\Orders\Models;

use Illuminate\Database\Eloquent\Model;

class Shipment extends Model
{
    protected $fillable = ['order_id', 'carrier', 'tracking_code', 'status', 'shipped_at', 'delivered_at', 'address_snapshot'];

    protected $casts = ['address_snapshot' => 'array', 'shipped_at' => 'datetime', 'delivered_at' => 'datetime'];

    public function order()
    {
        return $this->belongsTo(Order::class);
    }
}
