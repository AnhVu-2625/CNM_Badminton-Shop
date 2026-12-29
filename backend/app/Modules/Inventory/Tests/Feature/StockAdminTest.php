<?php

namespace App\Modules\Inventory\Tests\Feature;

use App\Modules\Authentication\Models\User;
use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Inventory\Models\Inventory;
use App\Modules\Inventory\Models\StockTransaction;
use App\Modules\UserManagement\Models\Permission;
use App\Modules\UserManagement\Models\Role;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class StockAdminTest extends TestCase
{
    use RefreshDatabase;

    private Inventory $row;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
        $this->row = ProductVariant::where('sku', 'CAU-VC-MA-ong-12-qua')->firstOrFail()->inventory;
    }

    public function test_a_receipt_adds_stock_and_writes_the_ledger(): void
    {
        $before = $this->row->quantity;
        $this->as('admin')->postJson('/api/v1/admin/inventory/receipts', [
            'items' => [['variant_id' => $this->row->variant_id, 'quantity' => 12]], 'note' => 'Phiếu NCC 15',
        ])->assertCreated();

        $this->assertSame($before + 12, $this->row->refresh()->quantity);
        $move = StockTransaction::where('inventory_id', $this->row->id)->latest('id')->first();
        $this->assertSame(['import', 12, 'Phiếu NCC 15'], [$move->type, $move->quantity, $move->note]);
        $this->as('admin')->getJson('/api/v1/admin/inventory/'.$this->row->id)->assertOk()
            ->assertJsonPath('data.movements.0.type', 'import')->assertJsonPath('data.movements.0.quantity', 12)
            ->assertJsonPath('data.movements.0.actor', User::where('username', 'admin')->value('name'));
    }

    public function test_an_invalid_receipt_changes_nothing(): void
    {
        $before = $this->row->quantity;
        $good = ['variant_id' => $this->row->variant_id, 'quantity' => 5];
        foreach ([[], [['quantity' => 0] + $good], [['quantity' => -3] + $good], [$good, $good], [$good, ['variant_id' => 999999, 'quantity' => 1]]] as $items) {
            $this->as('admin')->postJson('/api/v1/admin/inventory/receipts', ['items' => $items])->assertUnprocessable();
        }
        $this->assertSame($before, $this->row->refresh()->quantity);
        $this->assertSame(0, StockTransaction::where('type', 'import')->where('inventory_id', $this->row->id)->count());
    }

    public function test_receiving_needs_the_inventory_permission(): void
    {
        $body = ['items' => [['variant_id' => $this->row->variant_id, 'quantity' => 1]]];
        $this->postJson('/api/v1/admin/inventory/receipts', $body)->assertUnauthorized();
        $this->as('customer')->postJson('/api/v1/admin/inventory/receipts', $body)->assertForbidden();
        $role = Role::where('name', 'EMPLOYEE')->firstOrFail();
        $permission = Permission::firstOrCreate(['name' => 'manage_inventory']);
        $role->permissions()->syncWithoutDetaching([$permission->id]);
        $this->as('staff')->postJson('/api/v1/admin/inventory/receipts', $body)->assertCreated();
        $role->permissions()->detach($permission->id);
        $this->as('staff')->postJson('/api/v1/admin/inventory/receipts', $body)->assertForbidden();
        $this->as('staff')->getJson('/api/v1/admin/inventory')->assertOk()->assertJsonPath('can_receive', false);
    }

    public function test_states_count_what_can_still_be_sold(): void
    {
        $this->row->update(['quantity' => 6, 'reserved_quantity' => 6, 'min_stock' => 2]);
        $page = $this->as('admin')->getJson('/api/v1/admin/inventory?state=out')->assertOk();
        $this->assertContains($this->row->id, array_column($page->json('data'), 'id'));
        $counts = $page->json('counts');
        $this->assertSame($counts['all'], $counts['low'] + $counts['ok']);
        foreach (['low', 'ok', 'out'] as $state) {
            $this->as('admin')->getJson("/api/v1/admin/inventory?state=$state")->assertJsonPath('total', $counts[$state]);
        }
        $this->as('admin')->getJson('/api/v1/admin/inventory?q=cau-vc-ma')->assertJsonPath('total', 1)
            ->assertJsonPath('counts.low', 1)->assertJsonPath('summary.all', $counts['all']);
        $this->as('admin')->getJson('/api/v1/admin/inventory?category=qua-cau-long&sort=name')->assertOk()
            ->assertJsonPath('data.0.variant.product.category.slug', 'qua-cau-long');
    }

    private function as(string $username): static
    {
        $this->app['auth']->forgetGuards();

        return $this->withToken(User::where('username', $username)->firstOrFail()->createToken('test')->plainTextToken);
    }
}
