<?php

namespace App\Modules\BadmintonUtilities\Database\Seeders;

use App\Modules\Catalog\Models\Brand;
use App\Modules\Catalog\Models\Category;
use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Inventory\Models\Inventory;
use App\Modules\Inventory\Models\StockTransaction;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class ModuleSeeder extends Seeder
{
    public function run(): void
    {
        DB::transaction(function () {
            $brands = Brand::pluck('id', 'name');
            foreach (['Yonex' => 39, 'Victor' => 39.5, 'Mizuno' => 40] as $brand => $start) {
                if (! isset($brands[$brand])) {
                    continue;
                }
                for ($i = -4; $i <= 10; $i++) {
                    DB::table('shoe_sizes')->insertOrIgnore(['brand_id' => $brands[$brand], 'cm' => 25 + $i / 2, 'eu' => $start + $i / 2]);
                }
            }
            if (! isset($brands['Yonex'])) {
                return;
            }
            $accessories = Product::where('sku', 'PK-YX-AC102')->pluck('id')->all();
            foreach ([['bg65', 'Cước Yonex BG65', 125000, 40000], ['bg80', 'Cước Yonex BG80', 185000, 50000], ['cover', 'Bao vợt Yonex', 149000, null]] as [$slug,$name,$price,$fee]) {
                $category = Category::where('slug', $fee ? 'phu-kien' : 'balo-tui-vot')->value('id');
                if (! $category) {
                    continue;
                }
                $p = Product::firstOrCreate(['sku' => 'M14-'.$slug], ['category_id' => $category, 'brand_id' => $brands['Yonex'], 'name' => $name, 'slug' => 'm14-'.$slug, 'base_price' => $price, 'published_at' => now(), 'status' => 'active']);
                $accessories[] = $p->id;
                if (! $p->wasRecentlyCreated) {
                    continue;
                }
                $v = ProductVariant::create(['product_id' => $p->id, 'sku' => 'M14-'.$slug.'-01', 'name' => $name, 'price' => $price, 'is_active' => true]);
                $inv = Inventory::create(['variant_id' => $v->id, 'quantity' => 30, 'reserved_quantity' => 0]);
                StockTransaction::create(['inventory_id' => $inv->id, 'variant_id' => $v->id, 'quantity' => 30, 'type' => 'import', 'reference_type' => 'm14_seed', 'created_at' => now()]);
                if ($fee) {
                    DB::table('string_options')->insert(['variant_id' => $v->id, 'fee' => $fee]);
                }
            }
            foreach (['VOT-YX-100ZZ' => [88, 305, 5, 13], 'VOT-VC-90K' => [83, 290, 3, 12.5], 'VOT-LN-AF80' => [80, 300, 2, 12]] as $sku => [$weight,$balance,$stiffness,$max_kg]) {
                $product_id = Product::where('sku', $sku)->value('id');
                if (! $product_id) {
                    continue;
                }
                DB::table('racket_specs')->insertOrIgnore(compact('product_id', 'weight', 'balance', 'stiffness', 'max_kg'));
                foreach ($accessories as $accessory_id) {
                    DB::table('product_pairings')->insertOrIgnore(compact('product_id', 'accessory_id'));
                }
            }
        });
    }
}
