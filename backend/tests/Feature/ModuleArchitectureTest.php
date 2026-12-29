<?php

namespace Tests\Feature;

use App\Modules\Authentication\Models\User;
use App\Modules\Catalog\Models\Product;
use App\Modules\Orders\Models\Order;
use App\Modules\Reviews\Models\Review;
use Illuminate\Support\Facades\Route;
use Tests\TestCase;

class ModuleArchitectureTest extends TestCase
{
    public function test_all_fourteen_modules_have_runtime_routes_and_migration_directories(): void
    {
        $modules = glob(app_path('Modules/*'), GLOB_ONLYDIR);
        $this->assertCount(14, $modules);

        foreach ($modules as $module) {
            $this->assertFileExists($module.'/Routes/api.php');
            $this->assertDirectoryExists($module.'/Database/Migrations');
            $this->assertFileExists($module.'/Database/Seeders/ModuleSeeder.php');
            $this->assertContains($module.'/Database/Migrations', app('migrator')->paths());
        }
    }

    public function test_existing_api_paths_and_guards_remain_available(): void
    {
        $routes = collect(Route::getRoutes()->getRoutes())
            ->filter(fn ($route) => str_starts_with($route->uri(), 'api/v1/'));

        $this->assertGreaterThanOrEqual(39, $routes->count()); // Member modules add routes to the original 39.

        foreach ($routes as $route) {
            $action = $route->getActionName();
            [$controller, $method] = explode('@', $action);
            $this->assertStringStartsWith('App\\Modules\\', $controller);
            $this->assertTrue(class_exists($controller), $controller);
            $this->assertTrue(method_exists($controller, $method), $action);

            if (str_starts_with($route->uri(), 'api/v1/admin/')) {
                $this->assertContains('auth:sanctum', $route->gatherMiddleware());
                $this->assertNotEmpty(array_filter($route->gatherMiddleware(), fn ($guard) => str_starts_with($guard, 'role:') && str_contains($guard, 'ADMIN')));
            }
        }

        $this->assertSame(
            'App\\Modules\\CartCheckout\\Http\\Controllers\\CheckoutController@checkout',
            $routes->first(fn ($route) => $route->uri() === 'api/v1/checkout' && in_array('POST', $route->methods()))->getActionName()
        );
    }

    public function test_moved_models_keep_tables_factory_and_cross_module_relations(): void
    {
        $this->assertSame('users', (new User)->getTable());
        $this->assertSame('App\\Models\\User', (new User)->getMorphClass());
        $this->assertSame('products', (new Product)->getTable());
        $this->assertSame('orders', (new Order)->getTable());
        $this->assertInstanceOf(User::class, User::factory()->make());
        $this->assertInstanceOf(User::class, (new Order)->user()->getRelated());
        $this->assertInstanceOf(
            Review::class,
            (new Product)->reviews()->getRelated()
        );
    }

    public function test_protected_api_still_rejects_unauthenticated_requests(): void
    {
        $this->getJson('/api/v1/admin/products')->assertUnauthorized();
        $this->getJson('/api/v1/admin/inventory')->assertUnauthorized();
        $this->getJson('/api/v1/admin/customers')->assertUnauthorized();
    }
}
