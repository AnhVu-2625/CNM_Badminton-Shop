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

    private function as(User $user): static
    {
        $this->app['auth']->forgetGuards();

        return $this->withToken($user->createToken('test')->plainTextToken);
    }
}
