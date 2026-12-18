<?php

namespace App\Models;



use Illuminate\Database\Eloquent\Model;

class Stocktaking extends Model
{
    protected $fillable = ['code','status','note','created_by','completed_at'];
    protected $casts = ['completed_at' => 'datetime'];
    public function items() { return $this->hasMany(StocktakingItem::class); }
}
