<?php

namespace App\Modules\Catalog\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Catalog\Models\Brand;
use App\Modules\Catalog\Models\Category;
use App\Modules\Catalog\Models\Product;
use Illuminate\Http\Request;

class CatalogController extends Controller
{
    public function categories()
    {
        return response()->json(['data' => Category::where('is_active', true)->orderBy('name')->get()]);
    }

    public function brands()
    {
        return response()->json(['data' => Brand::where('is_active', true)->orderBy('name')->get()]);
    }

    public function products(Request $request)
    {
        $q = Product::query()->with(['category:id,name,slug', 'brand:id,name,slug', 'variants.inventory', 'images'])
            ->where('status', 'active');
        if ($s = $request->query('q')) {
            $q->where(function ($w) use ($s) {
                $w->where('name', 'like', "%$s%")->orWhere('sku', 'like', "%$s%")->orWhere('description', 'like', "%$s%");
            });
        }
        if ($c = $request->query('category')) {
            $q->whereHas('category', fn ($qq) => $qq->where('slug', $c)->orWhere('id', $c));
        }
        if ($b = $request->query('brand')) {
            $q->whereHas('brand', fn ($qq) => $qq->where('slug', $b)->orWhere('id', $b));
        }
        if ($min = $request->query('min_price')) {
            $q->where('base_price', '>=', $min);
        }
        if ($max = $request->query('max_price')) {
            $q->where('base_price', '<=', $max);
        }
        $sort = $request->query('sort', 'newest');
        match ($sort) {
            'price_asc' => $q->orderBy('base_price', 'asc'),
            'price_desc' => $q->orderBy('base_price', 'desc'),
            'name' => $q->orderBy('name'),
            default => $q->orderByDesc('published_at')->orderByDesc('id'),
        };
        $perPage = min((int) $request->query('per_page', 12), 50);

        return response()->json($q->paginate($perPage));
    }

    public function show(string $slug)
    {
        $p = Product::with(['category', 'brand', 'variants.inventory', 'images', 'reviews.user:id,name'])
            ->where('status', 'active')->where(fn ($q) => $q->where('slug', $slug)->orWhere('id', $slug))->firstOrFail();

        return response()->json(['data' => $p]);
    }
}
