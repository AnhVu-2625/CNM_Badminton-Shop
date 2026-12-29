<?php

namespace App\Modules\CartCheckout\Tests\Feature;

use App\Modules\Authentication\Models\User;
use App\Modules\CartCheckout\Events\OrderPlaced;
use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Inventory\Models\StockTransaction;
use App\Modules\Orders\Models\Order;
use App\Modules\UserManagement\Models\Permission;
use App\Modules\UserManagement\Models\Role;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

class CounterSaleTest extends TestCase
{
    use RefreshDatabase;

    private ProductVariant $shuttles;

    private User $admin;

    private User $staff;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
        Order::query()->forceDelete();
        $this->shuttles = ProductVariant::where('sku', 'CAU-VC-MA-ong-12-qua')->firstOrFail(); // 560.000₫, 40 in stock
        $this->admin = User::where('username', 'admin')->firstOrFail();
        $this->staff = User::where('username', 'staff')->firstOrFail();
    }

    public function test_a_sale_is_paid_completed_and_counted_everywhere_at_once(): void
    {
        Event::fake([OrderPlaced::class]);
        $sale = $this->sell($this->staff, ['quantity' => 1])->assertCreated()->assertJsonPath('data.total', 560000);

        $order = Order::findOrFail($sale->json('data.id'));
        $this->assertSame(
            ['pos', 'completed', 'paid', 'pos_cash', 'Khách lẻ', $this->staff->id],
            [$order->source, $order->status, $order->payment_status, $order->payment_method, $order->customer_name, $order->assigned_to],
        );
        $this->assertSame(0, (int) $order->shipping_fee); // An online order of this size would pay for delivery.
        $this->assertSame([560000, 'paid'], [(int) $order->payments()->first()->amount, $order->payments()->first()->status]);
        $this->assertSame(39, $this->stock());
        $this->assertSame([-1, $this->staff->id], array_values(StockTransaction::where('reference_id', $order->id)->first()->only(['quantity', 'performed_by'])));
        $this->as($this->staff)->getJson("/api/v1/admin/orders/$order->id")->assertOk()
            ->assertJsonPath('data.source', 'pos')->assertJsonPath('data.next', [])
            ->assertJsonPath('data.timeline.1.action', 'sold_at_counter')->assertJsonPath('data.timeline.1.actor', $this->staff->name);
        $this->as($this->admin)->getJson('/api/v1/admin/dashboard/stats')->assertJsonPath('data.today', ['revenue' => 560000, 'orders' => 1]);
        Event::assertDispatchedTimes(OrderPlaced::class, 1);
    }

    public function test_only_admins_and_employees_with_the_permission_can_sell(): void
    {
        $customer = User::where('username', 'customer')->firstOrFail();
        foreach ([[null, 401], [$customer, 403]] as [$user, $status]) {
            $this->sell($user)->assertStatus($status);
            $this->as($user)->getJson('/api/v1/admin/counter/products')->assertStatus($status);
        }
        $this->sell($this->admin)->assertCreated();
        $this->as($this->staff)->getJson('/api/v1/admin/dashboard/stats')->assertJsonPath('data.can_sell', true);

        Role::where('name', 'EMPLOYEE')->first()->permissions()->detach(Permission::where('name', 'use_pos')->value('id'));
        $this->sell($this->staff)->assertForbidden()->assertJsonPath('code', 'PERMISSION_DENIED');
        $this->as($this->staff)->getJson('/api/v1/admin/counter/products')->assertForbidden();
        $this->as($this->staff)->getJson('/api/v1/admin/dashboard/stats')->assertJsonPath('data.can_sell', false);

        $this->admin->update(['status' => 'locked']);
        $this->sell($this->admin)->assertForbidden();
        $this->assertSame(1, Order::count());
    }

    public function test_the_server_sets_prices_and_refuses_an_outdated_total(): void
    {
        $this->sell($this->staff, ['quantity' => 2, 'unit_price' => 1], ['total' => 1, 'expected_total' => 1000])
            ->assertConflict()->assertJsonPath('code', 'TOTAL_CHANGED')->assertJsonPath('details.total', 1120000);
        $this->sell($this->staff, ['quantity' => 2, 'unit_price' => 1], ['total' => 1, 'expected_total' => 1120000])->assertCreated()->assertJsonPath('data.total', 1120000);
    }

    public function test_nothing_is_saved_when_a_line_cannot_be_sold(): void
    {
        $this->shuttles->inventory->update(['quantity' => 5, 'reserved_quantity' => 3]);
        $this->sell($this->staff, ['quantity' => 3])->assertConflict()->assertJsonPath('code', 'INSUFFICIENT_STOCK')->assertJsonPath('details.available', 2);
        Product::whereKey($this->shuttles->product_id)->update(['status' => 'inactive']);
        $this->sell($this->staff)->assertConflict()->assertJsonPath('code', 'VARIANT_UNAVAILABLE');
        $this->sell($this->staff, ['variant_id' => 999999])->assertConflict();
        $this->assertSame([0, 5], [Order::count(), $this->stock()]);
    }

    public function test_repeating_a_sale_creates_one_order(): void
    {
        $first = $this->sell($this->staff, key: 'counter-key-1')->assertCreated();
        $this->sell($this->staff, key: 'counter-key-1')->assertOk()->assertJsonPath('data.id', $first->json('data.id'));
        $this->sell($this->admin, key: 'counter-key-1')->assertCreated(); // keys belong to one person
        $this->assertSame([2, 38], [Order::count(), $this->stock()]);
    }

    public function test_an_admin_can_void_a_mistaken_sale_on_the_same_day_once(): void
    {
        $before = $this->stock();
        $id = $this->sell($this->staff, ['quantity' => 3])->assertCreated()->json('data.id');
        $void = fn (User $by, array $data = ['note' => 'Bấm nhầm size']) => $this->as($by)->postJson("/api/v1/admin/orders/$id/void", $data);
        $void($this->staff)->assertForbidden();
        $void($this->admin, [])->assertUnprocessable()->assertJsonValidationErrors('note');
        $this->assertSame($before - 3, $this->stock());
        $this->as($this->admin)->getJson("/api/v1/admin/orders/$id")->assertJsonPath('data.can_void', true);

        $void($this->admin)->assertOk()->assertJsonPath('data.status', 'cancelled')->assertJsonPath('data.payment_status', 'refunded')
            ->assertJsonPath('data.can_void', false)->assertJsonPath('data.needs_refund', false);
        $this->assertSame($before, $this->stock());
        $void($this->admin)->assertStatus(409)->assertJsonPath('code', 'CANNOT_VOID');
        $this->assertSame($before, $this->stock());
        $this->as($this->admin)->getJson('/api/v1/admin/dashboard/stats')->assertOk()->assertJsonPath('data.today.revenue', 0);

        $id = $this->sell($this->staff)->assertCreated()->json('data.id');
        $this->travel(1)->days();
        $void($this->admin)->assertStatus(409);
    }

    public function test_wrong_input_is_explained(): void
    {
        $line = ['variant_id' => $this->shuttles->id, 'quantity' => 1];
        foreach ([
            'items' => ['items' => []], 'items.0.variant_id' => ['items' => [$line, $line]], 'items.0.quantity' => ['items' => [[...$line, 'quantity' => 0]]],
            'payment_method' => ['payment_method' => 'cod'], 'customer_phone' => ['customer_phone' => '123'],
        ] as $field => $change) {
            $this->sell($this->staff, data: $change)->assertUnprocessable()->assertJsonValidationErrors($field);
        }
        $this->sell($this->staff, data: ['customer_name' => 'Chị Lan', 'customer_phone' => '+84 901 234 567'])->assertCreated()
            ->assertJsonPath('data.customer_phone', '0901234567')->assertJsonPath('data.customer_name', 'Chị Lan');
    }

    public function test_search_matches_every_word_and_hides_what_is_not_sold(): void
    {
        $find = fn (string $q) => array_column($this->as($this->staff)->getJson('/api/v1/admin/counter/products?q='.urlencode($q))->assertOk()->json('data'), 'variant_id');
        $this->assertContains($this->shuttles->id, $find('cau-vc ma'));
        $this->assertSame([], $find('cau-vc khongco'));
        $this->assertSame([], $find('%'));
        $this->assertNotEmpty($find(''));
        Product::whereKey($this->shuttles->product_id)->update(['status' => 'inactive']);
        $this->assertNotContains($this->shuttles->id, $find('cau-vc'));
    }

    private function as(?User $user): static
    {
        $this->app['auth']->forgetGuards();
        $this->flushHeaders();

        return $user ? $this->withToken($user->createToken('test')->plainTextToken) : $this;
    }

    private function sell(?User $by, array $line = [], array $data = [], ?string $key = null): TestResponse
    {
        return $this->as($by)->postJson('/api/v1/admin/counter/orders', [
            'items' => [['variant_id' => $this->shuttles->id, 'quantity' => 1, ...$line]], 'payment_method' => 'pos_cash', ...$data,
        ], $key ? ['Idempotency-Key' => $key] : []);
    }

    private function stock(): int
    {
        return $this->shuttles->inventory()->value('quantity');
    }
}
