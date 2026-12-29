<?php

namespace App\Modules\Orders\Models;

use App\Modules\Authentication\Models\User;
use Illuminate\Database\Eloquent\Model;

class OrderHistory extends Model
{
    public const UPDATED_AT = null;

    protected $fillable = ['order_id', 'actor_id', 'action', 'from_status', 'to_status', 'note'];

    public function actor()
    {
        return $this->belongsTo(User::class, 'actor_id')->withTrashed();
    }
}
