<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Inventory extends Model
{
    protected $fillable = ['variant_id','quantity','reserved_quantity','min_stock','max_stock','updated_by'];
    public function variant() { return $this->belongsTo(ProductVariant::class, 'variant_id'); }
}
