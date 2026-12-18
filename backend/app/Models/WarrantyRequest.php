<?php

namespace App\Models;

use App\Modules\Catalog\Models\Product;
use App\Modules\Orders\Models\Order;

use Illuminate\Database\Eloquent\Model;

class WarrantyRequest extends Model
{
    protected $fillable = ['order_id','product_id','user_id','serial_or_note','issue_description','status','received_at','resolved_at','handled_by'];
    protected $casts = ['received_at'=>'datetime','resolved_at'=>'datetime'];
    public function order() { return $this->belongsTo(Order::class); }
    public function product() { return $this->belongsTo(Product::class); }
}
