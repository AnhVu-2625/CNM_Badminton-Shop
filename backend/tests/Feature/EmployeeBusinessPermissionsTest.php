<?php

namespace Tests\Feature;

use App\Modules\Authentication\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Tests\TestCase;

class EmployeeBusinessPermissionsTest extends TestCase
{
    use RefreshDatabase;

    private function requestAs(?string $token, string $method, string $path, array $data = [])
    {
        Auth::forgetGuards();
        $this->withHeader('Authorization', $token ? 'Bearer '.$token : '');
        return $this->json($method, '/api/v1/'.$path, $data);
    }

    public function test_granting_and_revoking_promotions_and_reports_controls_real_endpoints(): void
    {
        $this->seed();
        $admin = User::where('username', 'admin')->firstOrFail();
        $staff = User::where('username', 'staff')->firstOrFail();
        $customer = User::where('username', 'customer')->firstOrFail();
        $adminToken = $admin->createToken('admin-test')->plainTextToken;
        $oldToken = $staff->createToken('staff-old')->plainTextToken;
        $customerToken = $customer->createToken('customer-test')->plainTextToken;
        $paths = ['admin/promotions', 'admin/reports/sales', 'admin/reports/stock', 'admin/reports/export'];
        foreach ($paths as $path) {
            $this->requestAs(null, 'GET', $path)->assertUnauthorized();
            $this->requestAs($customerToken, 'GET', $path)->assertForbidden();
            $this->requestAs($oldToken, 'GET', $path)->assertForbidden();
            $this->requestAs($adminToken, 'GET', $path)->assertOk();
        }
        $grantPath = 'admin/users/'.$staff->id.'/permissions';
        $this->requestAs($adminToken, 'PUT', $grantPath, ['permissions' => ['manage_promotions', 'view_reports']])->assertOk();
        $this->requestAs($oldToken, 'GET', 'auth/permissions')->assertUnauthorized();
        $staffToken = $staff->createToken('staff-new')->plainTextToken;
        foreach ($paths as $path) $this->requestAs($staffToken, 'GET', $path)->assertOk();
        $promo = $this->requestAs($staffToken, 'POST', 'admin/promotions', [
            'name' => 'Permission test', 'type' => 'fixed', 'value' => 10000, 'code' => 'PERMISSION_TEST',
        ])->assertCreated()->json('data');
        $id = $promo['id'];
        $this->requestAs($staffToken, 'GET', 'admin/promotions/'.$id)->assertOk();
        $this->requestAs($staffToken, 'PUT', 'admin/promotions/'.$id, ['name' => 'Updated permission test'])->assertOk();
        $this->requestAs($staffToken, 'PATCH', 'admin/promotions/'.$id.'/status')->assertOk();
        $this->requestAs($staffToken, 'POST', 'admin/promotions/'.$id.'/coupons', ['code' => 'PERMISSION_TWO'])->assertCreated();
        $this->requestAs($staffToken, 'GET', 'admin/users')->assertForbidden();
        $this->requestAs($staffToken, 'PUT', $grantPath, ['permissions' => []])->assertForbidden();
        $this->requestAs($staffToken, 'GET', 'admin/orders')->assertForbidden();
        $this->requestAs($adminToken, 'PUT', $grantPath, ['permissions' => []])->assertOk();
        $this->requestAs($staffToken, 'GET', 'admin/reports/sales')->assertUnauthorized();
        $revoked = $staff->createToken('staff-revoked')->plainTextToken;
        foreach ($paths as $path) $this->requestAs($revoked, 'GET', $path)->assertForbidden();
        $this->requestAs($revoked, 'POST', 'admin/promotions', [])->assertForbidden();
        $this->requestAs($revoked, 'PUT', 'admin/promotions/'.$id, ['name' => 'Blocked'])->assertForbidden();
        $this->requestAs($revoked, 'PATCH', 'admin/promotions/'.$id.'/status')->assertForbidden();
        $this->assertDatabaseHas('promotions', ['id' => $id, 'name' => 'Updated permission test']);
    }
}
