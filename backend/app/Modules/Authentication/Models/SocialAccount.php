<?php

namespace App\Modules\Authentication\Models;

use Illuminate\Database\Eloquent\Model;

class SocialAccount extends Model
{
    protected $fillable = ['user_id', 'provider', 'provider_user_id', 'provider_email', 'token_meta'];

    protected $casts = ['token_meta' => 'array'];

    public function user()
    {
        return $this->belongsTo(User::class);
    }
}
