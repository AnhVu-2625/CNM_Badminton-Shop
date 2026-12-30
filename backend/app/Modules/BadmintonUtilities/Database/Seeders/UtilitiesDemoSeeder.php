<?php

namespace App\Modules\BadmintonUtilities\Database\Seeders;

use App\Modules\Catalog\Models\Product;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/** Explicit opt-in test data. Never run automatically in the production seed chain. */
class UtilitiesDemoSeeder extends Seeder
{
    public function run(): void
    {
        DB::transaction(function () {
            $rackets = Product::where('status', 'active')->whereHas('category', fn ($q) => $q->where('slug', 'vot-cau-long'))->get();
            foreach ($rackets as $product) {
                $specs = $product->specs ?? [];
                $weightText = $specs['Trọng lượng'] ?? '';
                $weight = str_contains($weightText, '5U') ? 78 : (str_contains($weightText, '4U') ? 83 : 88);
                $balanceText = $specs['Điểm cân bằng'] ?? '';
                $balance = str_contains($balanceText, 'Nặng') ? 305 : (str_contains($balanceText, 'Nhẹ') ? 285 : 295);
                $flex = mb_strtolower($specs['Độ cứng đũa'] ?? 'Trung bình');
                $stiffness = str_contains($flex, 'siêu cứng') ? 5 : (str_contains($flex, 'cứng') ? 4 : (str_contains($flex, 'dẻo') ? 2 : 3));
                // Numeric representatives for exercising the advisor, not manufacturer specifications.
                DB::table('racket_specs')->insertOrIgnore([
                    'product_id' => $product->id, 'weight' => $weight,
                    'balance' => $balance, 'stiffness' => $stiffness, 'max_kg' => 12,
                ]);
            }
            $brands = DB::table('brands')->where('is_active', true)->whereIn('id',
                Product::where('status', 'active')->whereHas('category', fn ($q) => $q->where('slug', 'giay-cau-long'))->select('brand_id')
            )->pluck('id');
            foreach ($brands as $brandId) {
                for ($step = 0; $step <= 16; $step++) {
                    DB::table('shoe_sizes')->insertOrIgnore([
                        'brand_id' => $brandId, 'cm' => 22 + $step * .5, 'eu' => 35 + $step * .5,
                    ]);
                }
            }
        });
    }
}
