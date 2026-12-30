<?php

namespace App\Modules\Catalog\Tests\Feature;

use App\Modules\Catalog\Database\Seeders\ExpandedCatalogSeeder;
use App\Modules\Catalog\Database\Seeders\ProductionCatalogSeeder;
use App\Modules\Catalog\Database\Seeders\CatalogPhotosSeeder;
use App\Modules\Catalog\Models\Brand;
use App\Modules\Catalog\Models\Category;
use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Models\ProductImage;
use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Inventory\Models\Inventory;
use App\Modules\Inventory\Models\StockTransaction;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ExpandedCatalogSeederTest extends TestCase
{
    use RefreshDatabase;

    public function test_production_import_repairs_placeholders_without_inventing_stock_or_replacing_uploaded_photos(): void
    {
        $this->seed(ProductionCatalogSeeder::class);
        $this->assertSame(0, Inventory::sum('quantity'));
        $this->assertSame(0, StockTransaction::count());
        $product = Product::where('slug', 'yonex-astrox-100zz')->firstOrFail();
        $product->update(['thumbnail' => null]);
        $image = $product->images()->firstOrFail();
        $image->update(['path' => 'products/placeholder-1.jpg']);
        $other = Product::where('id', '!=', $product->id)->firstOrFail();
        $other->update(['thumbnail' => '/storage/custom.jpg']);
        $other->images()->firstOrFail()->update(['path' => '/storage/custom.jpg']);
        $count = ProductImage::count();

        $this->seed(CatalogPhotosSeeder::class);
        $this->seed(CatalogPhotosSeeder::class);

        $this->assertSame('/images/products/yonex-astrox-100zz.webp', $product->fresh()->thumbnail);
        $this->assertSame('/images/products/yonex-astrox-100zz.webp', $image->fresh()->path);
        $this->assertSame('/storage/custom.jpg', $other->fresh()->thumbnail);
        $this->assertSame('/storage/custom.jpg', $other->images()->firstOrFail()->path);
        $this->assertSame($count, ProductImage::count());
    }

    public function test_repeated_import_preserves_existing_products_stock_media_and_soft_deletions(): void
    {
        $entries = json_decode(file_get_contents(__DIR__.'/../../Database/Data/products.json'), true, flags: JSON_THROW_ON_ERROR);
        $category = Category::create(['name' => 'Existing', 'slug' => $entries[0]['category'], 'is_active' => true]);
        $existing = Product::create([
            'category_id' => $category->id, 'name' => 'Custom product', 'sku' => $entries[0]['sku'],
            'slug' => $entries[0]['slug'], 'base_price' => 123456, 'status' => 'active',
        ]);
        $variant = $existing->variants()->create(['sku' => 'KEEP-STOCK', 'name' => 'Existing', 'price' => 123456, 'is_active' => true]);
        $variant->inventory()->create(['quantity' => 7, 'reserved_quantity' => 2]);
        $existing->images()->create(['path' => '/storage/products/existing.jpg', 'is_primary' => true]);
        $removed = Product::create([
            'category_id' => $category->id, 'name' => 'Removed product', 'sku' => $entries[1]['sku'],
            'slug' => $entries[1]['slug'], 'base_price' => 1, 'status' => 'inactive',
        ]);
        $removed->delete();

        $this->seed(ExpandedCatalogSeeder::class);
        $this->assertSame(count($entries), Product::withTrashed()->count());
        $this->assertSame(28, Brand::count());
        $this->assertSame(6, Category::count());
        $this->assertSame('Custom product', $existing->fresh()->name);
        $this->assertEquals(123456, $existing->fresh()->base_price);
        $this->assertSame(7, $variant->inventory->fresh()->quantity);
        $this->assertSame(2, $variant->inventory->fresh()->reserved_quantity);
        $this->assertSame('/storage/products/existing.jpg', $existing->images()->first()->path);
        $this->assertSoftDeleted('products', ['id' => $removed->id]);

        $added = Product::where('slug', $entries[2]['slug'])->firstOrFail();
        $addedVariant = $added->variants()->firstOrFail();
        $this->assertCount(2, $added->images);
        $this->assertSame($entries[2]['image'], $added->thumbnail);
        $this->assertSame(1, $added->images()->where('is_primary', true)->count());
        $this->assertSame(0, $addedVariant->inventory->reserved_quantity);
        $this->assertSame($addedVariant->inventory->quantity, StockTransaction::where('variant_id', $addedVariant->id)->sum('quantity'));
        $added->update(['base_price' => 234567]);
        $addedVariant->inventory->update(['quantity' => 6, 'reserved_quantity' => 1]);
        $counts = [Product::withTrashed()->count(), ProductVariant::count(), ProductImage::count(), Inventory::count(), StockTransaction::count()];

        $this->seed(ExpandedCatalogSeeder::class);
        $this->assertSame($counts, [Product::withTrashed()->count(), ProductVariant::count(), ProductImage::count(), Inventory::count(), StockTransaction::count()]);
        $this->assertEquals(234567, $added->fresh()->base_price);
        $this->assertSame(6, $addedVariant->inventory->fresh()->quantity);
        $this->assertSame(1, $addedVariant->inventory->fresh()->reserved_quantity);
        $this->assertSoftDeleted('products', ['id' => $removed->id]);
    }
}
