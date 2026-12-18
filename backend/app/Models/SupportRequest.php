<?php

namespace App\Models;

use App\Modules\Authentication\Models\User;

use Illuminate\Database\Eloquent\Model;

class SupportRequest extends Model
{
    protected $fillable = ['user_id','name','email','phone','subject','message','status','handled_by'];
    public function user() { return $this->belongsTo(User::class); }
}
