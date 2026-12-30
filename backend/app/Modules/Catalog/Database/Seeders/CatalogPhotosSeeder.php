<?php

namespace App\Modules\Catalog\Database\Seeders;

use App\Modules\Catalog\Models\Product;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/** Repairs only missing/placeholder photographs for exact catalog model matches. */
class CatalogPhotosSeeder extends Seeder
{
    public function run(): void
    {
        $entries = json_decode(file_get_contents(__DIR__.'/../Data/products.json'), true, flags: JSON_THROW_ON_ERROR);
        DB::transaction(function () use ($entries) {
            foreach ($entries as $entry) {
                $product = Product::where('slug', $entry['slug'])->lockForUpdate()->first();
                if (! $product) {
                    continue;
                }
                if (! $product->thumbnail || str_contains($product->thumbnail, 'placeholder-')) {
                    $product->update(['thumbnail' => $entry['image']]);
                }
                $images = $product->images()->lockForUpdate()->get();
                foreach ($images as $image) {
                    if (! $image->path || str_contains($image->path, 'placeholder-')) {
                        $image->update(['path' => $entry['image']]);
                    }
                }
                if ($images->isEmpty()) {
                    $product->images()->create(['path' => $entry['image'], 'is_primary' => true, 'sort_order' => 0]);
                }
            }
        });
    }
}
