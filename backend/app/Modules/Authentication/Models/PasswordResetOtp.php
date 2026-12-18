<?php

namespace App\Modules\Authentication\Models;

use Illuminate\Database\Eloquent\Model;

class PasswordResetOtp extends Model
{
    protected $fillable = ['user_id', 'email', 'otp_hash', 'expires_at', 'attempts', 'max_attempts', 'last_sent_at', 'used_at'];

    protected $casts = ['expires_at' => 'datetime', 'last_sent_at' => 'datetime', 'used_at' => 'datetime'];

    public function user()
    {
        return $this->belongsTo(User::class);
    }
}
