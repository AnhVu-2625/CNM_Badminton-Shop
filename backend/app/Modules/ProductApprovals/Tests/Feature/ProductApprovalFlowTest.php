<?php

namespace App\Modules\ProductApprovals\Tests\Feature;

use App\Modules\Authentication\Models\User;
use App\Modules\Catalog\Models\Category;
use App\Modules\Catalog\Models\Brand;
use App\Modules\Catalog\Models\Product;
use App\Modules\Inventory\Models\Inventory;
use App\Modules\Orders\Models\Order;
use App\Modules\ProductApprovals\Models\ProductApprovalRequest;
use App\Modules\UserManagement\Database\Seeders\RolePermissionSeeder;
use App\Modules\UserManagement\Models\Role;
use App\Modules\UserManagement\Models\UserPermissionSetting;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Testing\TestResponse;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ProductApprovalFlowTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private User $staff;

    private User $other;

    private Category $category;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
        $this->admin = $this->actor('ADMIN');
        $this->staff = $this->actor('EMPLOYEE');
        $this->other = $this->actor('EMPLOYEE');
        $this->category = Category::create(['name' => 'Vợt', 'slug' => 'vot-cau-long', 'is_active' => true]);
    }

    private function actor(string $role): User
    {
        $user = User::factory()->create(['status' => 'active']);
        $user->roles()->sync(Role::where('name', $role)->pluck('id'));

        return $user;
    }

    private function payload(): array
    {
        return ['reason' => 'Đề xuất sản phẩm', 'brand_id' => Brand::firstOrCreate(['slug' => 'approval-brand'], ['name' => 'Approval', 'is_active' => true])->id, 'category_id' => $this->category->id, 'name' => 'Vợt mới', 'sku' => 'APPROVAL-01', 'base_price' => 1000000,
            'variants' => [['sku' => 'APPROVAL-01-4U', 'name' => '4U', 'price' => 1000000]],
            'images' => [['path' => '/products/approval.jpg', 'is_primary' => true, 'sort_order' => 0]]];
    }

    private function product(): Product
    {
        $product = Product::create(['category_id' => $this->category->id, 'name' => 'Vợt hiện có', 'sku' => 'EXISTING', 'slug' => 'vot-hien-co', 'base_price' => 1200000, 'status' => 'active']);
        $variant = $product->variants()->create(['sku' => 'EXISTING-4U', 'name' => '4U', 'price' => 1200000, 'is_active' => true]);
        Inventory::create(['variant_id' => $variant->id, 'quantity' => 12, 'reserved_quantity' => 3]);

        return $product;
    }

    private function propose(string $type, array $data, ?int $productId = null): TestResponse
    {
        Sanctum::actingAs($this->staff);

        return $this->postJson('/api/v1/admin/product-approvals', ['type' => $type, 'product_id' => $productId, 'proposed_data' => array_diff_key($data, ['reason' => true]), 'reason' => 'Đề xuất cho đợt bán mới']);
    }

    private function approve(int $id): TestResponse
    {
        Sanctum::actingAs($this->admin);

        return $this->postJson("/api/v1/admin/product-approvals/$id/approve");
    }

    public function test_catalog_employee_submission_is_approved_once_with_images_and_zero_stock(): void
    {
        Sanctum::actingAs($this->staff);
        $id = $this->postJson('/api/v1/admin/products', $this->payload())->assertStatus(202)->json('data.id');
        $this->assertDatabaseMissing('products', ['sku' => 'APPROVAL-01']);
        $this->postJson("/api/v1/admin/product-approvals/$id/approve")->assertForbidden();
        $this->approve($id)->assertOk()->assertJsonPath('data.status', 'approved');
        $product = Product::where('sku', 'APPROVAL-01')->firstOrFail();
        $this->assertSame(0, $product->variants->first()->inventory->quantity);
        $this->assertSame('/products/approval.jpg', $product->images->first()->path);
        $this->approve($id)->assertUnprocessable();
        $this->assertDatabaseCount('products', 1);
        $this->assertDatabaseCount('stock_transactions', 0);
        $this->assertSame(1, ProductApprovalRequest::find($id)->histories()->where('action', 'approved')->count());
    }

    public function test_update_preserves_slug_stock_and_reservations_while_applying_images(): void
    {
        $product = $this->product();
        $variant = $product->variants->first();
        $data = ['name' => 'Vợt đổi tên', 'variants' => [['id' => $variant->id, 'sku' => $variant->sku, 'name' => '4U mới', 'price' => 1400000]], 'images' => $this->payload()['images']];
        $id = $this->propose('update', $data, $product->id)->assertCreated()->json('data.id');
        $this->approve($id)->assertOk();
        $this->assertDatabaseHas('products', ['id' => $product->id, 'name' => 'Vợt đổi tên', 'slug' => 'vot-hien-co']);
        $this->assertDatabaseHas('inventories', ['variant_id' => $variant->id, 'quantity' => 12, 'reserved_quantity' => 3]);
        $this->assertDatabaseHas('product_images', ['product_id' => $product->id, 'path' => '/products/approval.jpg']);
    }

    public function test_inventory_receipt_does_not_invalidate_a_product_proposal(): void
    {
        $product = $this->product();
        $id = $this->propose('update', ['name' => 'Vợt mới nhập'], $product->id)->assertCreated()->json('data.id');
        $product->variants->first()->inventory->increment('quantity', 5);
        $this->approve($id)->assertOk();
        $this->assertSame(17, $product->variants->first()->inventory->fresh()->quantity);
    }

    public function test_stale_product_proposal_cannot_overwrite_newer_data(): void
    {
        $product = $this->product();
        $id = $this->propose('update', ['name' => 'Đề xuất cũ'], $product->id)->assertCreated()->json('data.id');
        $product->update(['name' => 'Admin đã sửa']);
        $this->approve($id)->assertStatus(409);
        $this->assertSame('Admin đã sửa', $product->fresh()->name);
        $this->assertDatabaseHas('product_approval_requests', ['id' => $id, 'status' => 'pending']);
    }

    public function test_invalid_and_foreign_variant_payloads_are_rejected_before_submission(): void
    {
        $this->propose('create', [])->assertUnprocessable()->assertJsonValidationErrors(['name', 'sku', 'category_id', 'base_price']);
        $product = $this->product();
        $this->propose('create', array_replace($this->payload(), ['variants' => [['id' => $product->variants->first()->id, 'sku' => 'FOREIGN', 'price' => 100]]]))->assertUnprocessable();
        $this->propose('update', [], $product->id)->assertUnprocessable();
        $this->assertDatabaseCount('product_approval_requests', 0);
    }

    public function test_rejection_requires_a_reason_and_keeps_catalog_unchanged(): void
    {
        $product = $this->product();
        $id = $this->propose('update', ['name' => 'Không duyệt'], $product->id)->assertCreated()->json('data.id');
        Sanctum::actingAs($this->admin);
        $this->postJson("/api/v1/admin/product-approvals/$id/reject", [])->assertUnprocessable();
        $this->postJson("/api/v1/admin/product-approvals/$id/reject", ['reason' => 'Cần kiểm tra thông tin'])->assertOk();
        $this->approve($id)->assertUnprocessable();
        $this->assertSame('Vợt hiện có', $product->fresh()->name);
        $this->assertDatabaseHas('product_approval_histories', ['request_id' => $id, 'action' => 'rejected', 'note' => 'Cần kiểm tra thông tin']);
    }

    public function test_only_submitter_or_admin_can_cancel_and_cancel_is_final(): void
    {
        $id = $this->propose('create', $this->payload())->assertCreated()->json('data.id');
        Sanctum::actingAs($this->other);
        $this->getJson("/api/v1/admin/product-approvals/$id")->assertForbidden();
        $this->postJson("/api/v1/admin/product-approvals/$id/cancel")->assertForbidden();
        Sanctum::actingAs($this->staff);
        $this->postJson("/api/v1/admin/product-approvals/$id/cancel")->assertOk();
        $this->approve($id)->assertUnprocessable();
        $this->assertDatabaseMissing('products', ['sku' => 'APPROVAL-01']);
    }

    public function test_list_search_paging_and_pending_count_obey_actor_scope(): void
    {
        $this->propose('create', $this->payload())->assertCreated();
        Sanctum::actingAs($this->other);
        $this->getJson('/api/v1/admin/product-approvals')->assertOk()->assertJsonPath('total', 0)->assertJsonPath('summary.pending', 0);
        Sanctum::actingAs($this->staff);
        $this->getJson('/api/v1/admin/product-approvals?q=APPROVAL-01&per_page=1')->assertOk()->assertJsonPath('total', 1)->assertJsonPath('summary.pending', 1);
        $this->getJson('/api/v1/admin/product-approvals?per_page=0')->assertUnprocessable();
    }

    public function test_sku_claimed_while_pending_is_revalidated_without_partial_updates(): void
    {
        $id = $this->propose('create', $this->payload())->assertCreated()->json('data.id');
        Product::create(['category_id' => $this->category->id, 'name' => 'Đã có', 'sku' => 'APPROVAL-01', 'slug' => 'da-co', 'base_price' => 1, 'status' => 'active']);
        $this->approve($id)->assertUnprocessable();
        $this->assertDatabaseHas('product_approval_requests', ['id' => $id, 'status' => 'pending']);
        $this->assertDatabaseCount('product_approval_histories', 1);
    }

    public function test_revoked_product_permission_blocks_both_submission_entry_points(): void
    {
        UserPermissionSetting::create(['user_id' => $this->staff->id, 'permissions' => []]);
        Sanctum::actingAs($this->staff);
        $this->postJson('/api/v1/admin/products', $this->payload())->assertForbidden();
        $this->propose('create', $this->payload())->assertForbidden();
        $this->assertDatabaseCount('product_approval_requests', 0);
    }

    public function test_approved_stop_preserves_order_history_and_does_not_change_stock(): void
    {
        $product = $this->product();
        $variant = $product->variants->first();
        $order = Order::create(['code' => 'APPROVAL-HISTORY', 'user_id' => $this->admin->id, 'customer_name' => 'History',
            'customer_email' => $this->admin->email, 'customer_phone' => '0912345678', 'shipping_address' => ['line1' => '12 Le Loi', 'city' => 'HCM'], 'status' => 'completed',
            'payment_status' => 'paid', 'payment_method' => 'cod', 'subtotal' => 1200000, 'total' => 1200000,
            'discount_amount' => 0, 'shipping_fee' => 0, 'source' => 'online', 'placed_at' => now()]);
        $order->items()->create(['product_id' => $product->id, 'variant_id' => $variant->id, 'product_name' => $product->name,
            'sku' => $variant->sku, 'quantity' => 1, 'unit_price' => 1200000, 'line_total' => 1200000]);
        $id = $this->propose('delete', [], $product->id)->assertCreated()->json('data.id');
        $this->approve($id)->assertOk();
        $this->assertDatabaseHas('products', ['id' => $product->id, 'status' => 'inactive', 'deleted_at' => null]);
        $this->assertDatabaseHas('inventories', ['variant_id' => $variant->id, 'quantity' => 12, 'reserved_quantity' => 3]);
        $this->assertDatabaseCount('order_items', 1);
        $this->getJson('/api/v1/products/vot-hien-co')->assertNotFound();
    }

    public function test_approved_stop_keeps_unused_product_inactive(): void
    {
        $product = $this->product();
        $id = $this->propose('delete', [], $product->id)->assertCreated()->json('data.id');
        $this->approve($id)->assertOk();
        $this->assertDatabaseHas('products', ['id' => $product->id, 'status' => 'inactive', 'deleted_at' => null]);
        $this->approve($id)->assertUnprocessable();
    }

    public function test_pending_request_from_previous_main_can_still_be_approved_once(): void
    {
        $product = $this->product();
        $request = app(\App\Modules\ProductApprovals\Services\ApprovalWorkflow::class)
            ->submit($this->staff, 'update', ['name' => 'Đề xuất trước khi merge'], $product->id, 'Đổi tên');
        $this->approve($request->id)->assertOk();
        $this->assertSame('Đề xuất trước khi merge', $product->fresh()->name);
        $this->assertSame(12, $product->variants->first()->inventory->fresh()->quantity);
        $this->assertSame(1, $request->histories()->where('action', 'approved')->count());
        $this->approve($request->id)->assertUnprocessable();
    }
}
