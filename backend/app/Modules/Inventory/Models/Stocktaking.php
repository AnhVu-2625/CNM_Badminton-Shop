<?php

namespace App\Modules\Inventory\Models;

use App\Modules\Authentication\Models\User;
use Illuminate\Database\Eloquent\Model;

class Stocktaking extends Model
{
    protected $table = 'stocktakings';

    protected $fillable = ['code', 'status', 'note', 'created_by', 'completed_at'];

    protected $casts = ['completed_at' => 'datetime'];

    public function items()
    {
        return $this->hasMany(StocktakingItem::class, 'stocktaking_id');
    }

    public function creator()
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
