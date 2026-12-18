<?php

namespace App\Modules\UserManagement\Tests\Feature;

use App\Modules\Authentication\Models\User;
use App\Modules\Catalog\Models\Product;
use App\Modules\Inventory\Models\Inventory;
use App\Modules\Orders\Models\Order;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ModuleSeedTest extends TestCase
{
    use RefreshDatabase;

    public function test_module_models_and_seeders_integrate_with_existing_schema(): void
    {
        $this->seed();
        $this->assertTrue(User::where('username', 'admin')->firstOrFail()->hasRole('ADMIN'));
        $this->assertGreaterThan(0, Product::count());
        $this->assertGreaterThan(0, Inventory::count());
        $this->assertNotNull(Order::where('code', 'ORD-DEMO-0001')->firstOrFail()->user);
    }
}
