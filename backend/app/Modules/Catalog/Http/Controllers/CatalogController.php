<?php

namespace App\Modules\Catalog\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Catalog\Models\Brand;
use App\Modules\Catalog\Models\Category;
use App\Modules\Catalog\Models\Product;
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

    public function shopInfo()
    {
        return response()->json([
            'data' => config('shop.info', [
                'name' => 'Badminton Shop',
                'address' => '105 đường 3/2, Hải Châu, Đà Nẵng',
                'phone' => '0345678989',
                'email' => 'support@badminton.local',
                'hours' => '08:00 - 21:00 (Thứ 2 - Chủ nhật)',
                'shipping_note' => 'Giao hàng toàn quốc, miễn phí cho đơn từ 1.000.000đ.',
            ]),
        ]);
    }

    public function products(Request $request)
    {
        $filters = $request->validate([
            'q' => ['nullable', 'string', 'max:255'],
            'category' => ['nullable', 'string', 'max:255'],
            'brand' => ['nullable', 'string', 'max:255'],
            'min_price' => ['nullable', 'numeric', 'min:0'],
            'max_price' => ['nullable', 'numeric', 'min:0'],
            'featured' => ['nullable', 'boolean'],
            'sort' => ['nullable', 'in:newest,price_asc,price_desc,name,name_desc'],
            'per_page' => ['nullable', 'integer', 'between:1,50'],
            'page' => ['nullable', 'integer', 'min:1'],
        ]);

        $q = Product::query()->with([
            'category:id,name,slug',
            'brand:id,name,slug',
            'variants' => fn ($variants) => $variants->where('is_active', true)->orderBy('id')->with('inventory'),
            'images' => fn ($images) => $images->reorder()->orderByDesc('is_primary')->orderBy('sort_order')->orderBy('id'),
        ])->where('status', 'active');

        if (($s = trim((string) ($filters['q'] ?? ''))) !== '') {
            $q->where(function ($w) use ($s) {
                $w->whereLike('name', "%{$s}%", caseSensitive: false)
                    ->orWhereLike('sku', "%{$s}%", caseSensitive: false)
                    ->orWhereLike('short_description', "%{$s}%", caseSensitive: false)
                    ->orWhereLike('description', "%{$s}%", caseSensitive: false);
            });
        }
        if (($c = $filters['category'] ?? null) !== null && $c !== '') {
            $q->whereHas('category', fn (Builder $query) => $this->whereSlugOrId($query, (string) $c));
        }
        if (($b = $filters['brand'] ?? null) !== null && $b !== '') {
            $q->whereHas('brand', fn (Builder $query) => $this->whereSlugOrId($query, (string) $b));
        }
        if (isset($filters['min_price'])) {
            $q->where('base_price', '>=', $filters['min_price']);
        }
        if (isset($filters['max_price'])) {
            $q->where('base_price', '<=', $filters['max_price']);
        }
        if (array_key_exists('featured', $filters) && $filters['featured'] !== null) {
            $q->where('is_featured', filter_var($filters['featured'], FILTER_VALIDATE_BOOLEAN));
        }

        $sort = $filters['sort'] ?? 'newest';
        match ($sort) {
            'price_asc' => $q->orderBy('base_price', 'asc')->orderBy('id'),
            'price_desc' => $q->orderBy('base_price', 'desc')->orderBy('id'),
            'name' => $q->orderBy('name'),
            'name_desc' => $q->orderByDesc('name'),
            default => $q->orderByDesc('published_at')->orderByDesc('id'),
        };
        $perPage = (int) ($filters['per_page'] ?? 12);

        return response()->json($q->paginate($perPage));
    }

    public function show(string $slug)
    {
        $query = Product::with([
            'category',
            'brand',
            'variants' => fn ($variants) => $variants->where('is_active', true)->orderBy('id')->with('inventory'),
            'images' => fn ($images) => $images->reorder()->orderByDesc('is_primary')->orderBy('sort_order')->orderBy('id'),
            'reviews' => fn ($reviews) => $reviews->where('status', 'approved')
                ->orderByDesc('created_at')
                ->orderByDesc('id')
                ->with('user:id,name,avatar'),
        ])->where('status', 'active');
        $p = $this->whereSlugOrId($query, $slug)->firstOrFail();

        $approved = $p->reviews;
        $count = $approved->count();
        $distribution = [];
        foreach (range(1, 5) as $star) {
            $distribution[(string) $star] = $approved->where('rating', $star)->count();
        }
        $p->setAttribute('rating_summary', [
            'average' => $count > 0 ? round($approved->avg('rating'), 2) : 0.0,
            'count' => $count,
            'distribution' => $distribution,
        ]);

        $related = Product::query()
            ->with([
                'category:id,name,slug',
                'brand:id,name,slug',
                'images' => fn ($images) => $images->reorder()->orderByDesc('is_primary')->orderBy('sort_order')->orderBy('id'),
                'variants' => fn ($variants) => $variants->where('is_active', true)->orderBy('id')->with('inventory'),
            ])
            ->where('status', 'active')
            ->whereKeyNot($p->id)
            ->when($p->category_id, fn ($query) => $query->where('category_id', $p->category_id), fn ($query) => $query->whereNull('category_id'))
            ->orderByDesc('is_featured')
            ->orderByDesc('published_at')
            ->orderByDesc('id')
            ->limit(4)
            ->get();
        $p->setAttribute('related', $related);

        return response()->json(['data' => $p]);
    }

    private function whereSlugOrId(Builder $query, string $value): Builder
    {
        return $query->where(function (Builder $query) use ($value): void {
            $query->where('slug', $value);

            // PostgreSQL rejects text or overflowing numbers compared with bigint IDs.
            if (filter_var($value, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]) !== false) {
                $query->orWhereKey((int) $value);
            }
        });
    }
}
