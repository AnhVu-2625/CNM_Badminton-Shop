<?php

namespace App\Modules\Inventory\Tests\Feature;

use App\Modules\Authentication\Models\User;
use App\Modules\Catalog\Models\Brand;
use App\Modules\Catalog\Models\Category;
use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Inventory\Models\Inventory;
use App\Modules\Inventory\Models\StockTransaction;
use App\Modules\Inventory\Services\InventoryService;
use App\Modules\Orders\Models\Order;
use App\Modules\Orders\Models\OrderItem;
use App\Modules\UserManagement\Database\Seeders\RolePermissionSeeder;
use App\Modules\UserManagement\Models\Permission;
use App\Modules\UserManagement\Models\Role;
use App\Modules\UserManagement\Models\UserPermissionSetting;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Validation\ValidationException;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class InventoryModuleTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private User $employeeWithPerm;

    private User $employeeNoPerm;

    private User $customer;

    private ProductVariant $variant;

    private Inventory $inventory;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);

        $this->admin = $this->makeUserWithRole('ADMIN');
        $this->employeeWithPerm = $this->makeUserWithRole('EMPLOYEE');
        $this->customer = $this->makeUserWithRole('CUSTOMER');

        // Create an employee role without manage_inventory permission to test permission revocation
        $limitedRole = Role::create(['name' => 'EMPLOYEE_LIMITED', 'display_name' => 'Nhân viên xem kho']);
        $limitedRole->permissions()->sync([Permission::where('name', 'manage_orders')->value('id')]);
        $this->employeeNoPerm = User::factory()->create(['status' => 'active']);
        // Also attach EMPLOYEE role for route role:ADMIN,EMPLOYEE while testing missing manage_inventory
        $empRole = Role::where('name', 'EMPLOYEE')->first();
        $empRole->permissions()->detach(Permission::where('name', 'manage_inventory')->value('id'));
        $this->employeeNoPerm->roles()->sync([$empRole->id]);

        // Give employeeWithPerm a dedicated role that still holds manage_inventory
        $invRole = Role::create(['name' => 'INVENTORY_STAFF', 'display_name' => 'Nhân viên kho']);
        $invRole->permissions()->sync([Permission::where('name', 'manage_inventory')->value('id')]);
        $this->employeeWithPerm->roles()->sync([$empRole->id, $invRole->id]);
        UserPermissionSetting::create(['user_id' => $this->employeeWithPerm->id, 'permissions' => ['manage_inventory']]);

        $cat = Category::create(['name' => 'Vợt', 'slug' => 'vot', 'is_active' => true]);
        $brand = Brand::create(['name' => 'Yonex', 'slug' => 'yonex', 'is_active' => true]);
        $product = Product::create([
            'category_id' => $cat->id,
            'brand_id' => $brand->id,
            'name' => 'Yonex Astrox Test',
            'slug' => 'yonex-astrox-test',
            'sku' => 'VOT-TEST',
            'base_price' => 3000000,
            'status' => 'active',
        ]);
        $this->variant = ProductVariant::create([
            'product_id' => $product->id,
            'name' => '4U G5',
            'sku' => 'VOT-TEST-4U',
            'price' => 3000000,
            'is_active' => true,
        ]);
        $this->inventory = Inventory::create([
            'variant_id' => $this->variant->id,
            'quantity' => 10,
            'reserved_quantity' => 0,
            'min_stock' => 5,
        ]);
    }

    public function test_guest_and_customer_are_rejected_from_inventory_endpoints(): void
    {
        $this->getJson('/api/v1/admin/inventory')->assertUnauthorized();
        $this->postJson('/api/v1/admin/inventory/transactions', [])->assertUnauthorized();

        Sanctum::actingAs($this->customer);
        $this->getJson('/api/v1/admin/inventory')->assertForbidden();
        $this->getJson('/api/v1/admin/inventory/transactions')->assertForbidden();
        $this->postJson('/api/v1/admin/inventory/transactions', [
            'variant_id' => $this->variant->id,
            'type' => 'import',
            'quantity' => 5,
            'note' => 'Hack',
        ])->assertForbidden();
    }

    public function test_employee_without_inventory_permission_can_view_only_while_permitted_employee_and_admin_can_mutate(): void
    {
        // Employee WITHOUT manage_inventory: can read, blocked on mutate/stocktaking
        Sanctum::actingAs($this->employeeNoPerm);
        $this->getJson('/api/v1/admin/inventory?q=astrox')->assertOk();
        $this->getJson('/api/v1/admin/inventory/transactions')->assertOk();
        $this->postJson('/api/v1/admin/inventory/transactions', [
            'variant_id' => $this->variant->id,
            'type' => 'import',
            'quantity' => 5,
            'note' => 'No perm test',
        ])->assertForbidden();
        $this->postJson('/api/v1/admin/inventory/stocktakings', [
            'items' => [['variant_id' => $this->variant->id, 'counted_qty' => 10]],
        ])->assertForbidden();

        // Employee WITH manage_inventory: allowed to import and log before/after
        Sanctum::actingAs($this->employeeWithPerm);
        $this->postJson('/api/v1/admin/inventory/transactions', [
            'variant_id' => $this->variant->id,
            'type' => 'import',
            'quantity' => 5,
            'note' => 'Nhập hàng đợt mới',
        ])->assertCreated()->assertJsonPath('data.quantity_before', 10)->assertJsonPath('data.quantity_after', 15);

        // Admin: can adjust & export, blocked if negative
        Sanctum::actingAs($this->admin);
        $this->postJson('/api/v1/admin/inventory/transactions', [
            'variant_id' => $this->variant->id,
            'type' => 'export',
            'quantity' => 3,
            'note' => 'Xuất mẫu trưng bày',
        ])->assertCreated()->assertJsonPath('data.quantity_before', 15)->assertJsonPath('data.quantity_after', 12);

        $this->postJson('/api/v1/admin/inventory/transactions', [
            'variant_id' => $this->variant->id,
            'type' => 'export',
            'quantity' => 999,
            'note' => 'Xuất quá tồn',
        ])->assertStatus(422);

        $this->assertSame(12, $this->inventory->fresh()->quantity);
    }

    public function test_stocktaking_workflow_and_double_completion_guard(): void
    {
        Sanctum::actingAs($this->admin);

        $create = $this->postJson('/api/v1/admin/inventory/stocktakings', [
            'note' => 'Kiểm kê cuối tháng',
            'items' => [
                ['variant_id' => $this->variant->id, 'counted_qty' => 8, 'note' => 'Hao hụt 2'],
            ],
        ])->assertCreated();

        $stocktakingId = $create->json('data.id');
        $this->assertSame(10, $this->inventory->fresh()->quantity); // Still draft

        $this->postJson("/api/v1/admin/inventory/stocktakings/{$stocktakingId}/complete")
            ->assertOk()
            ->assertJsonPath('data.status', 'completed');

        $this->assertSame(8, $this->inventory->fresh()->quantity);
        $this->assertDatabaseHas('stock_transactions', [
            'variant_id' => $this->variant->id,
            'type' => 'stocktake',
            'quantity' => -2,
            'quantity_before' => 10,
            'quantity_after' => 8,
        ]);

        // Second complete blocked
        $this->postJson("/api/v1/admin/inventory/stocktakings/{$stocktakingId}/complete")
            ->assertStatus(422);
    }

    public function test_competing_orders_cannot_oversell_and_cancellation_restores_once(): void
    {
        $service = app(InventoryService::class);
        $this->inventory->update(['quantity' => 6]);

        $order1 = $this->createOrderWithQty('ORD-INV-1', 4);
        $order2 = $this->createOrderWithQty('ORD-INV-2', 4);

        // First order succeeds and is idempotent if called twice
        $this->assertTrue($service->deductForOrder($order1, $this->customer->id));
        $this->assertFalse($service->deductForOrder($order1, $this->customer->id));
        $this->assertSame(2, $this->inventory->fresh()->quantity);

        // Second order fails because remaining available is 2 < 4
        try {
            $service->deductForOrder($order2, $this->customer->id);
            $this->fail('Expected ValidationException when overselling.');
        } catch (ValidationException $e) {
            $this->assertSame(2, $this->inventory->fresh()->quantity);
        }

        // Release order1 restores once; calling release twice is idempotent
        $this->assertTrue($service->releaseForOrder($order1, $this->customer->id, 'Khách hủy đơn'));
        $this->assertFalse($service->releaseForOrder($order1, $this->customer->id, 'Khách hủy đơn'));
        $this->assertSame(6, $this->inventory->fresh()->quantity);
        $this->assertSame(
            1,
            StockTransaction::where('reference_type', 'order_cancel')->where('reference_id', $order1->id)->count()
        );
    }

    public function test_reserve_commit_and_release_lifecycle_for_online_payments(): void
    {
        $service = app(InventoryService::class);
        $order = $this->createOrderWithQty('ORD-STRIPE-1', 3);

        $this->assertTrue($service->reserveForOrder($order, $this->customer->id));
        $this->assertFalse($service->reserveForOrder($order, $this->customer->id));
        $inv = $this->inventory->fresh();
        $this->assertSame(10, $inv->quantity);
        $this->assertSame(3, $inv->reserved_quantity);
        $this->assertSame(7, $inv->availableQuantity());

        // Commit on payment success (idempotent)
        $this->assertTrue($service->commitReservedForOrder($order, $this->customer->id));
        $this->assertFalse($service->commitReservedForOrder($order, $this->customer->id));
        $inv = $this->inventory->fresh();
        $this->assertSame(7, $inv->quantity);
        $this->assertSame(0, $inv->reserved_quantity);

        // Order expired before payment -> release reserve
        $expiredOrder = $this->createOrderWithQty('ORD-STRIPE-2', 2);
        $this->assertTrue($service->reserveForOrder($expiredOrder, $this->customer->id));
        $this->assertSame(2, $this->inventory->fresh()->reserved_quantity);
        $this->assertTrue($service->releaseForOrder($expiredOrder, null, 'Hết hạn thanh toán'));
        $this->assertFalse($service->releaseForOrder($expiredOrder, null, 'Hết hạn thanh toán'));
        $this->assertSame(0, $this->inventory->fresh()->reserved_quantity);
        $this->assertSame(7, $this->inventory->fresh()->quantity);
    }

    private function makeUserWithRole(string $roleName): User
    {
        $user = User::factory()->create(['status' => 'active']);
        $roleId = Role::where('name', $roleName)->value('id');
        $user->roles()->sync([$roleId]);

        return $user;
    }

    private function createOrderWithQty(string $code, int $qty): Order
    {
        $order = Order::create([
            'code' => $code,
            'user_id' => $this->customer->id,
            'customer_name' => 'Buyer',
            'customer_phone' => '0900000000',
            'shipping_address' => ['line1' => '123 Test', 'city' => 'TP.HCM'],
            'status' => 'pending',
            'payment_status' => 'unpaid',
            'payment_method' => 'cod',
            'subtotal' => 3000000 * $qty,
            'discount_amount' => 0,
            'shipping_fee' => 0,
            'total' => 3000000 * $qty,
            'source' => 'online',
            'placed_at' => now(),
        ]);

        OrderItem::create([
            'order_id' => $order->id,
            'product_id' => $this->variant->product_id,
            'variant_id' => $this->variant->id,
            'product_name' => 'Yonex Astrox Test',
            'variant_name' => $this->variant->name,
            'sku' => $this->variant->sku,
            'quantity' => $qty,
            'unit_price' => 3000000,
            'line_total' => 3000000 * $qty,
        ]);

        return $order;
    }
}
