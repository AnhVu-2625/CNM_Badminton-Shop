<?php

namespace App\Modules\Catalog\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Catalog\Models\Brand;
use App\Modules\Catalog\Models\Category;
use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Models\ProductVariant;
use Illuminate\Database\Eloquent\Builder;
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
            $q->whereHas('category', fn (Builder $query) => $this->whereSlugOrId($query, $c));
        }
        if ($b = $request->query('brand')) {
            $q->whereHas('brand', fn (Builder $query) => $this->whereSlugOrId($query, $b));
        }
        if ($min = $request->query('min_price')) {
            $q->where('base_price', '>=', $min);
        }
        if ($max = $request->query('max_price')) {
            $q->where('base_price', '<=', $max);
        }
        $this->soldOutLast($q);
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
        $query = Product::with(['category', 'brand', 'variants.inventory', 'images', 'reviews.user:id,name'])
            ->where('status', 'active');
        $p = $this->whereSlugOrId($query, $slug)->firstOrFail();

        return response()->json(['data' => $p]);
    }

    /** Products nobody can buy right now sink below the others, whatever the sorting. */
    private function soldOutLast(Builder $products): void
    {
        $sellable = ProductVariant::query()->selectRaw('1')
            ->join('inventories', 'inventories.variant_id', '=', 'product_variants.id')
            ->whereColumn('product_variants.product_id', 'products.id')
            ->where('product_variants.is_active', true)
            ->whereRaw('inventories.quantity > inventories.reserved_quantity');
        $products->orderByRaw("case when exists ({$sellable->toSql()}) then 0 else 1 end", $sellable->getBindings());
    }

    private function whereSlugOrId(Builder $query, string $value): Builder
    {
        return $query->where(function (Builder $query) use ($value): void {
            $query->where('slug', $value);

            // PostgreSQL rejects text or overflowing numbers compared with bigint IDs.
            if (filter_var($value, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]) !== false) {
                $query->orWhereKey($value);
            }
        });
    }
}
