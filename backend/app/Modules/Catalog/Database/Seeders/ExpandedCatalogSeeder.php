<?php

namespace App\Modules\Catalog\Database\Seeders;

use App\Modules\Catalog\Models\Brand;
use App\Modules\Catalog\Models\Category;
use App\Modules\Catalog\Models\Product;
use App\Modules\Inventory\Models\StockTransaction;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use RuntimeException;

/** Adds the sourced photo catalog without changing existing products, prices or warehouse stock. */
class ExpandedCatalogSeeder extends Seeder
{
    private const CATEGORIES = [
        'vot-cau-long' => 'Vợt cầu lông', 'giay-cau-long' => 'Giày cầu lông',
        'qua-cau-long' => 'Quả cầu lông', 'ao-quan-the-thao' => 'Áo quần thể thao',
        'phu-kien' => 'Phụ kiện', 'balo-tui-vot' => 'Balo/Túi vợt',
    ];

    private const BRANDS = [
        'yonex' => 'Yonex', 'victor' => 'Victor', 'lining' => 'Li-Ning', 'mizuno' => 'Mizuno',
        'hundred' => 'Hundred', 'kumpoo' => 'Kumpoo', 'apacs' => 'Apacs', 'kawasaki' => 'Kawasaki',
        'felet' => 'Felet', 'proace' => 'Proace', 'fleet' => 'Fleet', 'vs' => 'VS',
        'flypower' => 'FlyPower', 'adidas' => 'Adidas', 'forza' => 'Forza', 'asics' => 'Asics',
        'lefus' => 'Lefus', 'kamito' => 'Kamito', 'taro' => 'Taro', 'donex-pro' => 'Donex Pro',
        'victec' => 'Victec', 'gosen' => 'Gosen', 'kizuna' => 'Kizuna', 'ba-sao' => 'Ba Sao',
        'hai-yen' => 'Hải Yến', 'lac-viet' => 'Lạc Việt', 'le-quang' => 'Lê Quang', 'binh-minh' => 'Bình Minh',
    ];

    public function run(): void
    {
        $entries = json_decode(file_get_contents(__DIR__.'/../Data/products.json'), true, flags: JSON_THROW_ON_ERROR);
        $created = 0;
        $skipped = 0;

        DB::transaction(function () use ($entries, &$created, &$skipped) {
            $categories = [];
            foreach (self::CATEGORIES as $slug => $name) {
                // Do not resurrect a taxonomy the shop deliberately deleted.
                $categories[$slug] = Category::withTrashed()->firstOrCreate(['slug' => $slug], ['name' => $name, 'is_active' => true]);
            }
            $brands = [];
            foreach (self::BRANDS as $slug => $name) {
                $brands[$slug] = Brand::whereIn('slug', $slug === 'lining' ? ['lining', 'li-ning'] : [$slug])->first()
                    ?? Brand::firstOrCreate(['name' => $name], ['slug' => $slug, 'is_active' => true]);
            }
            foreach ($entries as $position => $entry) {
                if (Product::withTrashed()->where('slug', $entry['slug'])->orWhereRaw('lower(sku) = ?', [mb_strtolower($entry['sku'])])->exists()) {
                    $skipped++;
                    continue;
                }
                $category = $categories[$entry['category']] ?? throw new RuntimeException('Unknown catalog category.');
                $brand = $brands[$entry['brand']] ?? throw new RuntimeException('Unknown catalog brand.');
                if ($category->trashed() || ! $category->is_active || ! $brand->is_active) {
                    $skipped++;
                    continue;
                }
                if ($entry['price'] <= 0 || $entry['variants'] === [] || ! str_starts_with($entry['image'], '/images/products/')) {
                    throw new RuntimeException('Invalid sourced catalog entry: '.$entry['slug']);
                }
                $product = Product::create([
                    'category_id' => $category->id, 'brand_id' => $brand->id,
                    'name' => $entry['name'], 'slug' => $entry['slug'], 'sku' => $entry['sku'],
                    'short_description' => $entry['short_description'], 'description' => $entry['description'],
                    'base_price' => $entry['price'], 'status' => ($entry['active'] ?? true) ? 'active' : 'inactive',
                    'is_featured' => $entry['featured'], 'thumbnail' => $entry['image'],
                    'specs' => $entry['specs'] ?: null, 'published_at' => now()->subMinutes($position),
                ]);
                $product->images()->create(['path' => $entry['image'], 'is_primary' => true, 'sort_order' => 0]);
                $product->images()->create([
                    'path' => '/images/products/large/'.$entry['slug'].'.webp', 'is_primary' => false, 'sort_order' => 1,
                ]);
                foreach ($entry['variants'] as $name) {
                    $sku = $entry['sku'].'-'.Str::slug((string) $name);
                    $variant = $product->variants()->create([
                        'sku' => $sku, 'name' => (string) $name, 'price' => $entry['price'],
                        'compare_at_price' => $entry['list_price'], 'is_active' => true,
                        'size' => in_array($entry['category'], ['giay-cau-long', 'ao-quan-the-thao']) ? (string) $name : null,
                    ]);
                    $quantity = $this->initialQuantity($sku);
                    $inventory = $variant->inventory()->create(['quantity' => $quantity, 'reserved_quantity' => 0, 'min_stock' => 5]);
                    if ($quantity > 0) {
                        StockTransaction::create([
                        'inventory_id' => $inventory->id, 'variant_id' => $variant->id, 'type' => 'import', 'quantity' => $quantity,
                        'reference_type' => 'expanded_catalog_seed', 'reference_id' => $product->id,
                        'note' => 'Tồn kho mẫu phục vụ kiểm thử; không phải số tồn từ nhà cung cấp.', 'created_at' => now(),
                        ]);
                    }
                }
                $created++;
            }
        });

        $this->command?->info("Catalog: added {$created}; preserved/skipped {$skipped} existing or disabled products.");
    }

    protected function initialQuantity(string $sku): int
    {
        return 8 + (int) sprintf('%u', crc32($sku)) % 25;
    }
}
