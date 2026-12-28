<?php

namespace App\Modules\UserManagement\Tests\Feature;

use App\Modules\Authentication\Tests\Support\Tv1TestCase;

class UserManagementTest extends Tv1TestCase
{
    public function test_admin_endpoints_reject_guests_customers_and_employees(): void
    {
        $this->api('GET', '/admin/users')->assertUnauthorized();
        foreach (['CUSTOMER', 'EMPLOYEE'] as $role) {
            $user = $this->person($role);
            $this->api('GET', '/admin/users', [], $this->token($user))->assertForbidden();
        }
    }

    public function test_admin_can_create_update_search_and_soft_delete_accounts(): void
    {
        $admin = $this->person('ADMIN');
        $token = $this->token($admin);
        $data = ['name' => 'Employee test', 'email' => 'employee@example.test', 'username' => 'employee_test', 'password' => 'Password@123', 'password_confirmation' => 'Password@123', 'role' => 'EMPLOYEE'];
        $id = $this->api('POST', '/admin/users', $data, $token)->assertCreated()->assertJsonPath('data.roles.0', 'EMPLOYEE')->json('data.id');
        $this->api('PUT', '/admin/users/'.$id, ['name' => 'Updated person'], $token)->assertOk()->assertJsonPath('data.name', 'Updated person');
        $this->api('GET', '/admin/users?q=Updated&role=EMPLOYEE', [], $token)->assertOk()->assertJsonPath('total', 1)->assertJsonMissingPath('data.0.password');
        $this->api('DELETE', '/admin/users/'.$id, [], $token)->assertOk();
        $this->assertSoftDeleted('users', ['id' => $id]);
    }

    public function test_last_active_administrator_cannot_be_locked_demoted_or_deleted(): void
    {
        $admin = $this->person('ADMIN');
        $token = $this->token($admin);
        $this->api('PUT', '/admin/users/'.$admin->id, ['status' => 'locked'], $token)->assertUnprocessable();
        $this->api('PUT', '/admin/users/'.$admin->id, ['role' => 'CUSTOMER'], $token)->assertUnprocessable();
        $this->api('DELETE', '/admin/users/'.$admin->id, [], $token)->assertUnprocessable();
        $this->assertTrue($admin->fresh()->hasRole('ADMIN'));
    }

    public function test_lock_and_role_changes_revoke_old_tokens_immediately(): void
    {
        $admin = $this->person('ADMIN');
        $customer = $this->person();
        $adminToken = $this->token($admin);
        $oldToken = $this->token($customer);
        $this->api('PUT', '/admin/users/'.$customer->id, ['status' => 'locked'], $adminToken)->assertOk();
        $this->api('GET', '/auth/me', [], $oldToken)->assertUnauthorized();
        $this->api('PUT', '/admin/users/'.$customer->id, ['status' => 'active'], $adminToken)->assertOk();
        $newToken = $this->token($customer);
        $this->api('PUT', '/admin/users/'.$customer->id, ['role' => 'EMPLOYEE'], $adminToken)->assertOk();
        $this->api('GET', '/auth/me', [], $newToken)->assertUnauthorized();
    }

    public function test_staff_customer_lookup_does_not_return_internal_accounts(): void
    {
        $this->person('ADMIN');
        $staff = $this->person('EMPLOYEE');
        $this->person();
        $this->api('GET', '/admin/customers', [], $this->token($staff))->assertOk()->assertJsonPath('total', 1);
    }
}
