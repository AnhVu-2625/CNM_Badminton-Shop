<?php

namespace App\Modules\UserManagement\Tests\Feature;

use App\Modules\Authentication\Tests\Support\Tv1TestCase;
use App\Modules\Orders\Models\Order;
use App\Modules\UserManagement\Database\Seeders\RolePermissionSeeder;
use App\Modules\UserManagement\Http\Middleware\EnsurePermission;
use App\Modules\UserManagement\Models\UserPermissionSetting;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Str;

class PermissionsAndHistoryTest extends Tv1TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
        Route::middleware(['api', 'auth:sanctum', EnsurePermission::class.':manage_inventory'])->get('/api/v1/tv1-permission-probe', fn () => response()->json(['allowed' => true]));
    }

    public function test_only_admin_can_manage_permissions_and_cannot_grant_admin_powers(): void
    {
        $staff = $this->person('EMPLOYEE');
        foreach (['CUSTOMER', 'EMPLOYEE'] as $role) {
            $token = $this->token($this->person($role));
            $this->api('GET', '/admin/permissions', [], $token)->assertForbidden();
            $this->api('GET', '/admin/users/'.$staff->id.'/permissions', [], $token)->assertForbidden();
            $this->api('PUT', '/admin/users/'.$staff->id.'/permissions', ['permissions' => ['manage_orders']], $token)->assertForbidden();
        }
        $this->api('GET', '/admin/permissions')->assertUnauthorized();
        $admin = $this->person('ADMIN');
        $token = $this->token($admin);
        foreach (['manage_users', 'approve_products', 'unknown'] as $invalid) {
            $this->api('PUT', '/admin/users/'.$staff->id.'/permissions', ['permissions' => [$invalid]], $token)->assertUnprocessable();
        }
        $this->api('PUT', '/admin/users/'.$staff->id.'/permissions', [], $token)->assertUnprocessable();
        $this->api('PUT', '/admin/users/'.$staff->id.'/permissions', ['permissions' => ['manage_orders', 'manage_orders']], $token)->assertUnprocessable();
        foreach ([$admin, $this->person()] as $invalidUser) {
            $this->api('PUT', '/admin/users/'.$invalidUser->id.'/permissions', ['permissions' => []], $token)->assertUnprocessable();
        }
        $this->assertDatabaseCount('user_permission_settings', 0);
    }

    public function test_changes_revoke_sessions_and_middleware_reads_current_permissions(): void
    {
        $staff = $this->person('EMPLOYEE');
        $old = $this->token($staff);
        $adminToken = $this->token($this->person('ADMIN'));
        $this->api('GET', '/tv1-permission-probe', [], $old)->assertOk();
        $this->api('PUT', '/admin/users/'.$staff->id.'/permissions', ['permissions' => ['manage_orders']], $adminToken)->assertOk()->assertJsonPath('data.permissions', ['manage_orders']);
        $this->api('GET', '/tv1-permission-probe', [], $old)->assertUnauthorized();
        $current = $this->token($staff);
        $this->api('GET', '/auth/permissions', [], $current)->assertOk()->assertExactJson(['data' => ['manage_orders']]);
        $this->api('GET', '/tv1-permission-probe', [], $current)->assertForbidden();
        $this->api('PUT', '/admin/users/'.$staff->id.'/permissions', ['permissions' => ['manage_inventory']], $adminToken)->assertOk();
        $this->api('GET', '/tv1-permission-probe', [], $this->token($staff))->assertOk();
        $this->api('PUT', '/admin/users/'.$staff->id.'/permissions', ['permissions' => []], $adminToken)->assertOk()->assertJsonPath('data.permissions', []);
        $this->assertFalse($staff->hasPermission('manage_inventory'));
        $this->api('GET', '/tv1-permission-probe', [], $this->token($staff))->assertForbidden();
    }

    public function test_same_grants_keep_tokens_but_role_change_removes_overrides_and_locked_users_have_no_permissions(): void
    {
        $staff = $this->person('EMPLOYEE');
        $admin = $this->person('ADMIN');
        $token = $this->token($admin);
        $path = '/admin/users/'.$staff->id;
        $this->api('PUT', $path.'/permissions', ['permissions' => ['manage_orders']], $token)->assertOk();
        $staffToken = $this->token($staff);
        $this->api('PUT', $path.'/permissions', ['permissions' => ['manage_orders']], $token)->assertOk();
        $this->api('GET', '/auth/permissions', [], $staffToken)->assertOk();
        $staff->update(['status' => 'locked']);
        $this->assertFalse($staff->hasPermission('manage_orders'));
        $this->api('PUT', $path, ['role' => 'CUSTOMER'], $token)->assertOk();
        $this->assertDatabaseMissing('user_permission_settings', ['user_id' => $staff->id]);
        $this->assertFalse($staff->fresh()->hasPermission('manage_orders'));
        $this->assertTrue($admin->hasPermission('manage_inventory'));
        $customer = $this->person();
        UserPermissionSetting::create(['user_id' => $customer->id, 'permissions' => ['manage_inventory']]);
        $this->assertFalse($customer->hasPermission('manage_inventory'));
    }

    public function test_purchase_history_is_admin_only_scoped_by_user_id_and_preserves_archived_records(): void
    {
        $customer = $this->person();
        $other = $this->person();
        $make = fn ($owner, $status, $total) => Order::create(['code' => 'TV1-'.Str::uuid(), 'user_id' => $owner,
            'customer_name' => $customer->name, 'customer_email' => $customer->email, 'customer_phone' => '0900000000',
            'shipping_address' => ['private' => 'address'], 'status' => $status, 'total' => $total, 'note' => 'private-note']);
        $completed = $make($customer->id, 'completed', '250000');
        $completed->items()->create(['product_name' => 'Test racket', 'sku' => 'TV1', 'quantity' => 2, 'unit_price' => 125000, 'line_total' => 250000]);
        $make($customer->id, 'cancelled', 90000)->delete();
        $make($other->id, 'completed', 500000);
        $make(null, 'completed', 700000); // Same email still does not establish account ownership.
        $path = '/admin/users/'.$customer->id.'/purchase-history';
        $this->api('GET', $path)->assertUnauthorized();
        foreach ([$customer, $other, $this->person('EMPLOYEE')] as $denied) {
            $this->api('GET', $path, [], $this->token($denied))->assertForbidden();
        }
        $adminToken = $this->token($this->person('ADMIN'));
        $result = $this->api('GET', $path.'?per_page=1', [], $adminToken)->assertOk()
            ->assertJsonPath('total', 2)->assertJsonPath('last_page', 2)->assertJsonPath('summary.orders_count', 2)
            ->assertJsonPath('summary.completed_count', 1)->assertJsonMissingPath('data.0.shipping_address')->assertJsonMissingPath('data.0.note');
        $this->assertSame(250000.0, (float) $result->json('summary.completed_total'));
        $this->api('GET', $path.'?per_page=1&page=2', [], $adminToken)->assertOk()->assertJsonPath('data.0.id', $completed->id)->assertJsonPath('data.0.items_count', 1);
        $this->api('GET', $path.'?per_page=1000', [], $adminToken)->assertUnprocessable();
        $this->api('GET', '/admin/users/99999999/purchase-history', [], $adminToken)->assertNotFound();
        $this->api('GET', '/admin/users/'.$other->id.'/purchase-history', [], $adminToken)->assertOk()->assertJsonPath('total', 1);
        $empty = $this->person();
        $this->api('GET', '/admin/users/'.$empty->id.'/purchase-history', [], $adminToken)->assertOk()->assertJsonPath('total', 0);
        $this->api('DELETE', '/admin/users/'.$customer->id, [], $adminToken)->assertOk();
        $this->api('GET', $path, [], $adminToken)->assertOk()->assertJsonPath('total', 2);
        $this->api('GET', '/admin/users/'.$this->person('EMPLOYEE')->id.'/purchase-history', [], $adminToken)->assertNotFound();
    }
}
