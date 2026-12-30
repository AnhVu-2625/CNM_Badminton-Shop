<?php

namespace App\Modules\ProductApprovals\Models;

use App\Modules\Authentication\Models\User;
use App\Modules\Catalog\Models\Product;
use Illuminate\Database\Eloquent\Model;

class ProductApprovalRequest extends Model
{
    protected $fillable = ['product_id', 'submitted_by', 'reviewed_by', 'type', 'status', 'old_data', 'proposed_data', 'reason', 'submitted_at', 'reviewed_at'];

    protected $casts = ['old_data' => 'array', 'proposed_data' => 'array', 'submitted_at' => 'datetime', 'reviewed_at' => 'datetime'];

    public function product()
    {
        return $this->belongsTo(Product::class);
    }

    public function submitter()
    {
        return $this->belongsTo(User::class, 'submitted_by');
    }

    public function reviewer()
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }

    public function feedback()
    {
        return $this->hasOne(ProductApprovalHistory::class, 'request_id')->whereIn('action', ['approved', 'rejected'])->orderByDesc('id');
    }

    public function histories()
    {
        return $this->hasMany(ProductApprovalHistory::class, 'request_id')->orderBy('id');
    }
}
