<?php

namespace App\Modules\Catalog\Models;

use App\Modules\ProductApprovals\Models\ProductApprovalRequest;
use App\Modules\Reviews\Models\Review;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Product extends Model
{
    use SoftDeletes;

    protected $fillable = ['category_id', 'brand_id', 'name', 'slug', 'sku', 'short_description', 'description', 'base_price', 'status', 'is_featured', 'thumbnail', 'specs', 'created_by', 'approved_by', 'published_at'];

    protected $casts = ['specs' => 'array', 'is_featured' => 'bool', 'published_at' => 'datetime', 'base_price' => 'decimal:2'];

    public function category()
    {
        return $this->belongsTo(Category::class);
    }

    public function brand()
    {
        return $this->belongsTo(Brand::class);
    }

    public function variants()
    {
        return $this->hasMany(ProductVariant::class);
    }

    public function images()
    {
        return $this->hasMany(ProductImage::class)->orderBy('sort_order')->orderBy('id');
    }

    public function approvalRequests()
    {
        return $this->hasMany(ProductApprovalRequest::class);
    }

    public function reviews()
    {
        return $this->hasMany(Review::class);
    }
}
