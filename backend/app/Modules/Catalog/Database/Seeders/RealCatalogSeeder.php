<?php

namespace App\Modules\Catalog\Database\Seeders;

use App\Modules\Catalog\Models\Brand;
use App\Modules\Catalog\Models\Category;
use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Models\ProductImage;
use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Inventory\Models\Inventory;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Real products, prices and specifications from Database/Data/products.json; each entry names its source page.
 * Stock is sample data: it is only set when a variant is new, so running this again never changes the shelf.
 */
class RealCatalogSeeder extends Seeder
{
    /**
     * Sample products of DemoDataSeeder without a real counterpart. They are no longer sold, but old orders still show them,
     * so each gets the photo of a similar product of the same brand.
     */
    private const INVENTED = ['yonex-tournament-tee' => 'yonex-10555ex-nam-xanh', 'victor-br9212' => 'victor-br5043-am-trang-xanh'];

    /** Brands in products.json, by slug. */
    private const BRANDS = [
        'yonex' => 'Yonex', 'victor' => 'Victor', 'lining' => 'Li-Ning', 'mizuno' => 'Mizuno', 'hundred' => 'Hundred',
        'kumpoo' => 'Kumpoo', 'apacs' => 'Apacs', 'kawasaki' => 'Kawasaki', 'felet' => 'Felet', 'proace' => 'Proace',
        'fleet' => 'Fleet', 'vs' => 'VS', 'flypower' => 'FlyPower', 'adidas' => 'Adidas', 'forza' => 'Forza', 'asics' => 'Asics',
        'lefus' => 'Lefus', 'kamito' => 'Kamito', 'taro' => 'Taro', 'donex-pro' => 'Donex Pro', 'victec' => 'Victec',
        'gosen' => 'Gosen', 'kizuna' => 'Kizuna', 'ba-sao' => 'Ba Sao', 'hai-yen' => 'Hải Yến', 'lac-viet' => 'Lạc Việt',
        'le-quang' => 'Lê Quang', 'binh-minh' => 'Bình Minh',
    ];

    public function run(): void
    {
        $entries = json_decode(file_get_contents(__DIR__.'/../Data/products.json'), true, flags: JSON_THROW_ON_ERROR);

        DB::transaction(function () use ($entries) {
            foreach (self::BRANDS as $slug => $name) {
                Brand::firstOrCreate(['slug' => $slug], ['name' => $name, 'is_active' => true]);
            }
            // The shop lists the newest first, so publishing one minute apart keeps the order of the file.
            foreach ($entries as $position => $entry) {
                $this->save($entry, now()->subMinutes($position));
            }
            foreach (self::INVENTED as $slug => $photo) {
                Product::where('slug', $slug)->update(['status' => 'inactive', 'thumbnail' => "/images/products/$photo.webp"]);
            }
        });
    }

    private function save(array $entry, Carbon $publishedAt): void
    {
        $product = Product::withTrashed()->updateOrCreate(['slug' => $entry['slug']], [
            'category_id' => Category::where('slug', $entry['category'])->firstOrFail()->id,
            'brand_id' => Brand::where('slug', $entry['brand'])->firstOrFail()->id,
            'name' => $entry['name'], 'sku' => $entry['sku'],
            'short_description' => $entry['short_description'], 'description' => $entry['description'],
            'base_price' => $entry['price'], 'status' => ($entry['active'] ?? true) ? 'active' : 'inactive', 'is_featured' => $entry['featured'],
            'thumbnail' => $entry['image'], 'specs' => $entry['specs'] ?: null, 'published_at' => $publishedAt,
        ]);
        ProductImage::updateOrCreate(['product_id' => $product->id, 'is_primary' => true], ['path' => $entry['image'], 'sort_order' => 0]);

        foreach ($entry['variants'] as $name) {
            $variant = ProductVariant::updateOrCreate(['sku' => $entry['sku'].'-'.Str::slug($name)], [
                'product_id' => $product->id, 'name' => $name, 'price' => $entry['price'],
                'compare_at_price' => $entry['list_price'], 'is_active' => true,
                'size' => $entry['category'] === 'giay-cau-long' ? $name : null, 'color' => null,
            ]);
            Inventory::firstOrCreate(['variant_id' => $variant->id], ['quantity' => 3 + crc32($variant->sku) % 28, 'min_stock' => 5]);
        }
    }
}
