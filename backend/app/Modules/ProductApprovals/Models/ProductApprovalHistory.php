<?php

namespace App\Modules\ProductApprovals\Models;

use App\Modules\Authentication\Models\User;
use Illuminate\Database\Eloquent\Model;

class ProductApprovalHistory extends Model
{
    protected $fillable = ['request_id', 'action', 'actor_id', 'note', 'payload'];

    protected $casts = ['payload' => 'array'];

    public function request()
    {
        return $this->belongsTo(ProductApprovalRequest::class, 'request_id');
    }

    public function actor()
    {
        return $this->belongsTo(User::class, 'actor_id');
    }
}
