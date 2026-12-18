<?php

namespace App\Modules\Authentication\Models;

use Illuminate\Database\Eloquent\Model;

class CustomerProfile extends Model
{
    protected $fillable = ['user_id', 'birthday', 'gender', 'notes'];

    protected $casts = ['birthday' => 'date'];

    public function user()
    {
        return $this->belongsTo(User::class);
    }
}
