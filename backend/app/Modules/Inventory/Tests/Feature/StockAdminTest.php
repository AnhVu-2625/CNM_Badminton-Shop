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

    public function test_a_receipt_sent_twice_is_counted_once_and_a_refused_one_can_be_sent_again(): void
    {
        $before = $this->row->quantity;
        $send = fn (int $quantity, string $key) => $this->as('admin')->postJson('/api/v1/admin/inventory/receipts',
            ['items' => [['variant_id' => $this->row->variant_id, 'quantity' => $quantity], ...($quantity === 7 ? [['variant_id' => 999999, 'quantity' => 1]] : [])]], ['Idempotency-Key' => $key]);
        $send(7, 'receipt-key-1')->assertUnprocessable();
        $send(5, 'receipt-key-1')->assertCreated();
        $send(5, 'receipt-key-1')->assertOk();
        $this->assertSame($before + 5, $this->row->refresh()->quantity);
        $send(5, 'receipt-key-2')->assertCreated();
        $this->assertSame($before + 10, $this->row->refresh()->quantity);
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

    public function test_a_correction_sets_the_real_quantity_and_says_who_and_why(): void
    {
        $this->row->update(['quantity' => 20, 'reserved_quantity' => 3]);
        $this->correct('staff', -4, 20)->assertCreated();
        $this->assertSame(16, $this->row->refresh()->quantity);
        $this->as('admin')->getJson('/api/v1/admin/inventory/'.$this->row->id)->assertOk()
            ->assertJsonPath('data.movements.0.type', 'adjust')->assertJsonPath('data.movements.0.quantity', -4)
            ->assertJsonPath('data.movements.0.note', 'Đếm lại kho')
            ->assertJsonPath('data.movements.0.actor', User::where('username', 'staff')->value('name'));
        $this->correct('admin', 5, 16)->assertCreated();
        $this->assertSame(21, $this->row->refresh()->quantity);
    }

    public function test_a_wrong_correction_changes_nothing(): void
    {
        $this->row->update(['quantity' => 20, 'reserved_quantity' => 3]);
        $this->correct('staff', -2, 22)->assertConflict()->assertJsonPath('code', 'STOCK_CHANGED')->assertJsonPath('quantity', 20);
        $this->correct('staff', -18, 20)->assertUnprocessable(); // 3 are kept for orders
        $this->correct('staff', 0, 20)->assertUnprocessable();
        $this->correct('staff', -1, 20, '')->assertUnprocessable();
        $this->row->update(['reserved_quantity' => 0]);
        $this->correct('staff', -21, 20)->assertUnprocessable();
        $this->correct('customer', -1, 20)->assertForbidden();
        Role::where('name', 'EMPLOYEE')->firstOrFail()->permissions()->detach(Permission::where('name', 'manage_inventory')->value('id'));
        $this->correct('staff', -1, 20)->assertForbidden();
        $this->assertSame(20, $this->row->refresh()->quantity);
        $this->assertSame(0, StockTransaction::where('type', 'adjust')->where('inventory_id', $this->row->id)->count());
    }

    private function correct(string $username, int $change, int $expected, string $note = 'Đếm lại kho')
    {
        return $this->as($username)->postJson('/api/v1/admin/inventory/transactions', [
            'variant_id' => $this->row->variant_id, 'type' => 'adjust', 'quantity' => $change, 'expected_quantity' => $expected, 'note' => $note,
        ]);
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
