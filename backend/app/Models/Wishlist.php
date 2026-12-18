<?php

namespace App\Models;

use App\Modules\Authentication\Models\User;

use Illuminate\Database\Eloquent\Model;

class Wishlist extends Model
{
    protected $fillable = ['user_id'];
    public function items() { return $this->hasMany(WishlistItem::class); }
    public function user() { return $this->belongsTo(User::class); }
}
