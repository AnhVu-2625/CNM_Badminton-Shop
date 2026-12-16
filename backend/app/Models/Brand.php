<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Brand extends Model
{
    protected $fillable = ['name','slug','logo','description','is_active'];
    protected $casts = ['is_active' => 'bool'];
    public function products() { return $this->hasMany(Product::class); }
}
