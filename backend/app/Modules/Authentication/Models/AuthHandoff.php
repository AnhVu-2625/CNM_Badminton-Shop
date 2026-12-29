<?php

namespace App\Modules\Authentication\Models;

use Illuminate\Database\Eloquent\Model;

class AuthHandoff extends Model
{
    protected $guarded = ['id'];

    protected $hidden = ['token_hash'];

    protected function casts(): array
    {
        return ['expires_at' => 'datetime', 'used_at' => 'datetime'];
    }
}
