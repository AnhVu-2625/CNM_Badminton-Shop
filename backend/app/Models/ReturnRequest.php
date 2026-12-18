<?php

namespace App\Models;

use App\Modules\Orders\Models\Order;

use Illuminate\Database\Eloquent\Model;

class ReturnRequest extends Model
{
    protected $fillable = ['order_id','order_item_id','user_id','type','reason','status','requested_at','resolved_at','resolution_note','handled_by'];
    protected $casts = ['requested_at'=>'datetime','resolved_at'=>'datetime'];
    public function order() { return $this->belongsTo(Order::class); }
}
