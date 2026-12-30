<?php

namespace App\Modules\ProductApprovals\Tests\Feature;

use App\Modules\Authentication\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class ApprovalAccessTest extends TestCase
{
    use RefreshDatabase;

    public function test_decisions_are_admin_only(): void
    {
        if (! str_starts_with(DB::getDatabaseName(), 'm14_check_')) {
            $this->markTestSkipped();
        }
        $this->seed();
        $path = '/api/v1/admin/product-approvals';
        $this->actingAs(User::where('username', 'staff')->firstOrFail(), 'sanctum');
        $this->getJson($path)->assertOk();
        $this->postJson($path, [])->assertUnprocessable();
        foreach (['approve', 'reject'] as $action) {
            $this->postJson("$path/999999/$action", ['reason' => 'Kiểm thử'])->assertForbidden();
        }
        $this->actingAs(User::where('username', 'admin')->firstOrFail(), 'sanctum');
        $this->getJson($path)->assertOk();
        $this->postJson("$path/999999/approve")->assertNotFound();
    }
}
