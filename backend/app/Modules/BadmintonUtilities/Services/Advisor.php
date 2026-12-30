<?php

namespace App\Modules\BadmintonUtilities\Services;

use App\Modules\Catalog\Models\Product;

class Advisor
{
    public function available()
    {
        return Product::where('status', 'active')->withWhereHas('variants', fn ($q) => $q
            ->where('is_active', true)->whereHas('inventory', fn ($q) => $q->whereColumn('quantity', '>', 'reserved_quantity'))
            ->orderBy('price'));
    }

    public function catalog(string $type)
    {
        $shoe = $type === 'shoes';

        return Product::where('status', 'active')
            ->whereHas('category', fn ($q) => $q->where('slug', $shoe ? 'giay-cau-long' : 'vot-cau-long'))
            ->with(['brand:id,name', 'category:id,slug,name', 'images', 'variants' => fn ($q) => $q->where('is_active', true)->with('inventory')->orderBy('price')])
            ->leftJoin('racket_specs as r', 'r.product_id', '=', 'products.id')
            ->get(['products.*', 'r.weight', 'r.balance', 'r.stiffness', 'r.max_kg'])
            ->map(function ($p) use ($shoe) {
                $p->price = (float) ($p->variants->first()?->price ?? $p->base_price);
                $p->sizes = $p->variants->pluck('size')->filter()->unique()->sort(SORT_NATURAL)->values();
                $p->colors = $p->variants->pluck('color')->filter()->unique()->values();
                $p->stock = $p->variants->sum(fn ($v) => max(0, ($v->inventory?->quantity ?? 0) - ($v->inventory?->reserved_quantity ?? 0)));
                $p->weights = $p->variants->pluck('weight_grams')->filter()->unique()->values();
                if (! $shoe && $p->weight !== null) {
                    $p->radar = $this->radar($p);
                }

                return $p->only(['id', 'name', 'slug', 'price', 'brand', 'category', 'images', 'thumbnail', 'variants', 'sizes', 'colors', 'stock', 'weights', 'weight', 'balance', 'stiffness', 'max_kg', 'radar']);
            });
    }

    private function radar(Product $p): array
    {
        return array_map(fn ($v, $lo, $hi) => round(100 * ($v - $lo) / ($hi - $lo)),
            [$p->weight, $p->balance, $p->stiffness, $p->max_kg], [50, 240, 0, 5], [110, 360, 5, 20]);
    }

    public function rackets()
    {
        return $this->available()->join('racket_specs as r', 'r.product_id', '=', 'products.id')
            ->whereHas('category', fn ($q) => $q->where('slug', 'vot-cau-long'))
            ->get(['products.id', 'products.name', 'products.slug', 'r.weight', 'r.balance', 'r.stiffness', 'r.max_kg'])
            ->map(function ($p) {
                $p->price = (float) $p->variants->first()->price;
                $p->unsetRelation('variants');
                $p->radar = $this->radar($p);

                return $p;
            });
    }

    public function recommend(array $answers)
    {
        $balance = ['attack' => 305, 'defense' => 285, 'mixed' => 295][$answers['style']];
        $weight = ['light' => 78, 'medium' => 83, 'strong' => 88][$answers['strength']];
        $flex = ['beginner' => 2, 'regular' => 3, 'advanced' => 5][$answers['level']];

        return $this->rackets()->filter(fn ($p) => $p->price <= $answers['budget'])
            ->map(function ($p) use ($balance, $weight, $flex) {
                $criteria = [
                    "Độ cứng $p->stiffness/5 (mục tiêu $flex/5)" => abs($p->stiffness - $flex) * 5,
                    "Cân bằng $p->balance mm (mục tiêu $balance mm)" => abs($p->balance - $balance),
                    "Trọng lượng $p->weight g (mục tiêu $weight g)" => abs($p->weight - $weight) * 2,
                ];
                asort($criteria);
                $p->score = array_sum($criteria);
                $p->reason = 'Gần tiêu chí nhất: '.implode(' · ', array_slice(array_keys($criteria), 0, 2)).'. Trong ngân sách.';

                return $p;
            })->sortBy([['score', 'asc'], ['price', 'asc']])->take(3)->values();
    }

    public function chat(string $text): string
    {
        $budget = PHP_INT_MAX;
        if (preg_match('/(\d+(?:[.,]\d+)?)\s*(triệu|tr|k|nghìn|m|đ|vnd)|\b(\d{5,})\b/u', $text, $m)) {
            $budget = isset($m[3]) ? (int) $m[3] : (float) str_replace(',', '.', $m[1]) * match ($m[2]) {
                'triệu','tr','m' => 1000000,'k','nghìn' => 1000,default => 1
            };
        }
        $list = $this->recommend([
            'budget' => $budget,
            'style' => str_contains($text, 'tấn công') ? 'attack' : (str_contains($text, 'phòng thủ') ? 'defense' : 'mixed'),
            'strength' => str_contains($text, 'yếu') ? 'light' : (str_contains($text, 'mạnh') ? 'strong' : 'medium'),
            'level' => str_contains($text, 'mới') ? 'beginner' : (preg_match('/nâng cao|chuyên/u', $text) ? 'advanced' : 'regular'),
        ]);

        return $list->map(fn ($p) => $p->name.' · '.number_format($p->price, 0, ',', '.').'đ. '.$p->reason)->implode("\n") ?: 'Không có vợt còn hàng trong ngân sách.';
    }
}
