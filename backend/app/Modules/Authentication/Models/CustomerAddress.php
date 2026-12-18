<?php

namespace App\Modules\Authentication\Models;

use Illuminate\Database\Eloquent\Model;

class CustomerAddress extends Model
{
    protected $fillable = ['user_id', 'receiver_name', 'phone', 'line1', 'line2', 'ward', 'district', 'city', 'is_default'];

    protected $casts = ['is_default' => 'bool'];

    public function user()
    {
        return $this->belongsTo(User::class);
    }
}
