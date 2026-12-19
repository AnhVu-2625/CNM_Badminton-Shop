<?php

namespace App\Modules\Catalog\Tests\Feature;

use App\Modules\Catalog\Models\Brand;
use App\Modules\Catalog\Models\Category;
use App\Modules\Catalog\Models\Product;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CatalogLookupTest extends TestCase
{
    use RefreshDatabase;

    private function fixture(): array
    {
        $category = Category::create(['name' => 'Rackets', 'slug' => 'vot-cau-long']);
        $brand = Brand::create(['name' => 'Yonex', 'slug' => 'yonex']);
        $product = Product::create([
            'name' => 'Active racket', 'slug' => 'racket-test', 'sku' => 'TEST-RACKET',
            'category_id' => $category->id, 'brand_id' => $brand->id,
            'base_price' => 1000000, 'status' => 'active',
        ]);
        $other = Category::create(['name' => 'Shoes', 'slug' => 'giay-cau-long']);
        Product::create([
            'name' => 'Other product', 'slug' => 'shoe-test', 'sku' => 'TEST-SHOE',
            'category_id' => $other->id, 'base_price' => 500000, 'status' => 'active',
        ]);

        return [$category, $brand, $product];
    }

    public function test_slug_filters_work_together_and_exclude_unrelated_products(): void
    {
        [, , $product] = $this->fixture();
        $this->getJson('/api/v1/products?category=vot-cau-long&brand=yonex')
            ->assertOk()->assertJsonPath('total', 1)->assertJsonPath('data.0.id', $product->id);
    }

    public function test_numeric_ids_remain_supported_for_filters_and_details(): void
    {
        [$category, $brand, $product] = $this->fixture();
        $this->getJson('/api/v1/products?category='.$category->id.'&brand='.$brand->id)
            ->assertOk()->assertJsonPath('total', 1)->assertJsonPath('data.0.id', $product->id);
        $this->getJson('/api/v1/products/'.$product->id)->assertOk()->assertJsonPath('data.id', $product->id);
    }

    public function test_unknown_and_oversized_numeric_slugs_do_not_cause_server_errors(): void
    {
        $this->fixture();
        foreach (['missing-item', '99999999999999999999999999999999999'] as $value) {
            $this->getJson('/api/v1/products?category='.$value.'&brand='.$value)
                ->assertOk()->assertJsonPath('total', 0);
            $this->getJson('/api/v1/products/'.$value)->assertNotFound();
        }
    }

    public function test_product_slugs_work_and_inactive_products_stay_hidden_by_id(): void
    {
        [, , $product] = $this->fixture();
        $this->getJson('/api/v1/products/'.$product->slug)->assertOk()->assertJsonPath('data.id', $product->id);
        $product->update(['status' => 'inactive']);
        $this->getJson('/api/v1/products/'.$product->id)->assertNotFound();
        $this->getJson('/api/v1/products/'.$product->slug)->assertNotFound();
    }
}
