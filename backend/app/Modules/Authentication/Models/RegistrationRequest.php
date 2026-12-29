<?php

namespace App\Modules\Authentication\Models;

use Illuminate\Database\Eloquent\Model;

class RegistrationRequest extends Model
{
    protected $guarded = ['id'];

    protected $hidden = ['challenge_hash', 'otp_hash', 'profile'];

    protected $casts = [
        'profile' => 'encrypted:array',
        'expires_at' => 'datetime',
        'last_sent_at' => 'datetime',
        'used_at' => 'datetime',
    ];
}
