<?php

namespace App\Modules\ProductApprovals\Tests\Feature;

use App\Modules\Authentication\Models\User;
use App\Modules\Catalog\Models\Product;
use App\Modules\ProductApprovals\Models\ProductApprovalRequest;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ApprovalListTest extends TestCase
{
    use RefreshDatabase;

    public function test_list_searches_counts_and_hides_other_peoples_requests(): void
    {
        $this->seed();
        $product = Product::where('slug', 'yonex-astrox-100zz')->firstOrFail();
        $admin = User::where('username', 'admin')->firstOrFail();
        $staff = User::where('username', 'staff')->firstOrFail();
        $make = fn (User $by, string $status, array $more = []) => ProductApprovalRequest::create(['type' => 'update', 'status' => $status,
            'proposed_data' => ['name' => 'Tên mới'], 'submitted_by' => $by->id, 'submitted_at' => now(), ...$more]);
        $first = $make($staff, 'pending', ['product_id' => $product->id]);
        $make($staff, 'approved', ['reviewed_by' => $admin->id, 'reviewed_at' => now()]);
        $make($admin, 'pending', ['type' => 'create', 'proposed_data' => ['name' => 'Vợt thử nghiệm', 'sku' => 'THU-1']]);

        $this->as($admin)->getJson('/api/v1/admin/product-approvals?status=pending')->assertOk()->assertJsonPath('total', 2)
            ->assertJsonPath('counts', ['approved' => 1, 'pending' => 2])->assertJsonPath('summary.approved_week', 1)
            ->assertJsonPath('summary.today', 3)->assertJsonPath('data.1.product.category.slug', 'vot-cau-long');
        $this->as($admin)->getJson('/api/v1/admin/product-approvals?q='.sprintf('PD-%04d', $first->id))->assertJsonPath('total', 1)->assertJsonPath('data.0.id', $first->id);
        $this->as($admin)->getJson('/api/v1/admin/product-approvals?q=THU-1')->assertJsonPath('total', 1);
        $this->as($staff)->getJson('/api/v1/admin/product-approvals')->assertJsonPath('total', 2)->assertJsonPath('summary.pending', 1);
    }

    public function test_approving_an_old_request_keeps_stock_and_newer_changes(): void
    {
        $this->seed();
        $admin = User::where('username', 'admin')->firstOrFail();
        $staff = User::where('username', 'staff')->firstOrFail();
        $product = Product::where('slug', 'yonex-astrox-100zz')->firstOrFail();
        $variant = $product->variants()->firstOrFail();
        $left = $variant->inventory->quantity;
        $request = function (int $price) use ($product, $staff) {
            $variants = $product->variants()->get()->map(fn ($v) => [...$v->only(['id', 'sku', 'name']), 'price' => $price, 'quantity' => 500])->all();
            $this->as($staff)->putJson("/api/v1/admin/products/{$product->id}", ['category_id' => $product->category_id, 'name' => $product->name,
                'slug' => $product->slug, 'sku' => $product->sku, 'base_price' => $price, 'variants' => $variants])->assertStatus(202);

            return ProductApprovalRequest::latest('id')->value('id');
        };
        [$first, $second] = [$request(1000), $request(2000)];
        $variant->inventory->decrement('quantity'); // sold while the requests were waiting
        $this->travel(5)->seconds();

        $this->as($admin)->postJson("/api/v1/admin/product-approvals/$first/approve")->assertOk();
        $this->assertSame([1000, $left - 1], [(int) $product->refresh()->base_price, $variant->inventory->refresh()->quantity]);
        $this->as($admin)->postJson("/api/v1/admin/product-approvals/$first/approve")->assertStatus(422);
        $this->as($admin)->postJson("/api/v1/admin/product-approvals/$first/reject", ['reason' => 'x'])->assertStatus(422);
        $this->as($staff)->postJson("/api/v1/admin/product-approvals/$first/cancel")->assertStatus(422);
        $this->as($admin)->postJson("/api/v1/admin/product-approvals/$second/approve")->assertStatus(409);
        $this->assertSame([1000, 'pending'], [(int) $product->refresh()->base_price, ProductApprovalRequest::find($second)->status]);

        $taken = ProductApprovalRequest::create(['type' => 'create', 'status' => 'pending', 'submitted_by' => $staff->id, 'submitted_at' => now(),
            'proposed_data' => ['name' => 'Trùng mã', 'sku' => $product->sku, 'category_id' => $product->category_id]]);
        $this->as($admin)->postJson("/api/v1/admin/product-approvals/{$taken->id}/approve")->assertStatus(422);
    }

    private function as(User $user): static
    {
        $this->app['auth']->forgetGuards();

        return $this->withToken($user->createToken('test')->plainTextToken);
    }
}
