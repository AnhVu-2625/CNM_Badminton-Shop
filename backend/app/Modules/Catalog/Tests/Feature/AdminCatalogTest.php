<?php

namespace App\Modules\Catalog\Tests\Feature;

use App\Modules\Authentication\Models\User;
use App\Modules\Catalog\Database\Seeders\RealCatalogSeeder;
use App\Modules\Catalog\Models\Product;
use App\Modules\Inventory\Models\Inventory;
use App\Modules\ProductApprovals\Models\ProductApprovalRequest;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AdminCatalogTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
        $this->withToken(User::where('username', 'admin')->firstOrFail()->createToken('test')->plainTextToken);
    }

    public function test_real_catalog_can_be_loaded_twice_without_touching_stock(): void
    {
        $known = Product::where('slug', 'yonex-astrox-100zz')->firstOrFail();
        $stock = $known->variants()->with('inventory')->get()->pluck('inventory.quantity', 'sku')->all();
        $this->seed(RealCatalogSeeder::class);
        $counts = [Product::count(), Inventory::count(), (int) Inventory::sum('quantity')];
        $this->seed(RealCatalogSeeder::class);

        $this->assertSame($counts, [Product::count(), Inventory::count(), (int) Inventory::sum('quantity')]);
        $this->assertSame(4599000, (int) $known->refresh()->base_price);
        foreach ($known->variants()->with('inventory')->get() as $variant) {
            $this->assertSame(4599000, (int) $variant->price);
            if (isset($stock[$variant->sku])) {
                $this->assertSame($stock[$variant->sku], $variant->inventory->quantity);
            }
        }
        $this->assertEmpty(array_diff(array_keys($stock), $known->variants()->pluck('sku')->all()));
        $this->assertSame('inactive', Product::where('slug', 'victor-br9212')->value('status'));
    }

    public function test_a_used_sku_is_refused_with_a_message(): void
    {
        $body = ['category_id' => 1, 'name' => 'Vợt thử', 'sku' => 'THU-1', 'base_price' => 100000, 'variants' => [['sku' => 'THU-1-A', 'name' => 'A', 'price' => 100000]]];
        $id = $this->postJson('/api/v1/admin/products', $body)->assertCreated()->json('data.id');
        $variant = Product::findOrFail($id)->variants()->value('id');
        $this->postJson('/api/v1/admin/products', $body)->assertUnprocessable()->assertJsonValidationErrors('sku');
        $this->postJson('/api/v1/admin/products', ['sku' => 'THU-2'] + $body)->assertUnprocessable()->assertJsonValidationErrors('variants');
        $body['variants'][0]['id'] = $variant;
        $this->putJson("/api/v1/admin/products/$id", ['slug' => 'vot-thu'] + $body)->assertOk()->assertJsonPath('data.slug', 'vot-thu');
        $body['variants'][] = ['sku' => 'THU-1-A', 'name' => 'B', 'price' => 1];
        $this->putJson("/api/v1/admin/products/$id", $body)->assertUnprocessable();
    }

    public function test_product_list_filters_sorts_and_counts(): void
    {
        $product = Product::where('slug', 'yonex-astrox-100zz')->firstOrFail();
        Product::where('slug', 'yonex-as30')->update(['status' => 'inactive']);
        ProductApprovalRequest::create(['product_id' => $product->id, 'type' => 'update', 'status' => 'pending', 'proposed_data' => ['name' => 'X'],
            'submitted_by' => User::where('username', 'staff')->value('id'), 'submitted_at' => now()]);

        $page = $this->getJson('/api/v1/admin/products?sort=price_desc&per_page=50')->assertOk();
        $prices = array_map('floatval', array_column($page->json('data'), 'base_price'));
        $this->assertSame(collect($prices)->sortDesc()->values()->all(), $prices);
        $counts = $page->json('counts');
        $this->assertSame([$counts['all'], 1, 1], [$counts['active'] + $counts['inactive'], $counts['inactive'], $counts['pending']]);
        $this->getJson('/api/v1/admin/products?status=pending')->assertJsonPath('total', 1)
            ->assertJsonPath('data.0.id', $product->id)->assertJsonPath('data.0.has_pending_request', true);
        $this->getJson('/api/v1/admin/products?category=giay-cau-long&q=yonex')->assertOk()->assertJsonPath('data.0.category.slug', 'giay-cau-long');
        $this->getJson('/api/v1/admin/products?q=khong-co')->assertJsonPath('total', 0)->assertJsonPath('summary.products', $counts['all']);
    }
}
