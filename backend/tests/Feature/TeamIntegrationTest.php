<?php

namespace Tests\Feature;

use App\Modules\Authentication\Models\User;
use App\Modules\BadmintonUtilities\Models\StringReminder;
use App\Modules\CartCheckout\Services\CheckoutService;
use App\Modules\Email\Models\EmailDelivery;
use App\Modules\Inventory\Models\Inventory;
use App\Modules\Inventory\Services\InventoryService;
use App\Modules\Orders\Models\Order;
use App\Modules\Promotions\Models\Coupon;
use App\Modules\UserManagement\Models\Role;
use App\Modules\UserManagement\Models\UserPermissionSetting;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class TeamIntegrationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
        $customer = User::factory()->create(['status' => 'active']);
        $customer->roles()->sync(Role::where('name', 'CUSTOMER')->pluck('id'));
        Sanctum::actingAs($customer);
    }

    private function selection(): array
    {
        $racket = DB::table('product_variants')->where('product_id', DB::table('products')->where('sku', 'VOT-YX-100ZZ')->value('id'))->min('id');

        return ['variant_id' => $racket, 'quantity' => 2, 'stringing' => [
            'variant_id' => DB::table('string_options')->orderBy('id')->value('variant_id'), 'kg' => 12, 'fee' => 0,
        ]];
    }

    private function checkout(array $override = []): array
    {
        return $this->postJson('/api/v1/checkout', array_replace([
            'customer_name' => 'Integration', 'customer_phone' => '0912345678',
            'shipping_address' => ['line1' => '12 Le Loi', 'city' => 'HCM'], 'payment_method' => 'cod',
        ], $override))->assertCreated()->json('data');
    }

    public function test_stringing_price_stock_coupon_and_email_share_one_order(): void
    {
        $line = $this->selection();
        $stringId = $line['stringing']['variant_id'];
        $before = Inventory::where('variant_id', $stringId)->value('quantity');
        $this->postJson('/api/v1/cart/items', $line)->assertCreated()
            ->assertJsonPath('data.items.0.stringing.fee', 40000);
        $order = $this->checkout(['coupon_code' => 'BADMINTON10']);
        $this->assertEquals(2 * (4690000 + 125000 + 40000), $order['subtotal']);
        $this->assertEquals($before - 2, Inventory::where('variant_id', $stringId)->value('quantity'));
        $this->assertDatabaseHas('coupon_usages', ['order_id' => $order['id'], 'status' => 'reserved']);
        $this->assertDatabaseHas('email_deliveries', ['event_key' => 'order:'.$order['id'].':confirmed']);
        $saved = Order::findOrFail($order['id']);
        app(CheckoutService::class)->release($saved, $saved->user);
        app(CheckoutService::class)->release($saved, $saved->user);
        $this->assertEquals($before, Inventory::where('variant_id', $stringId)->value('quantity'));
        $this->assertDatabaseHas('coupon_usages', ['order_id' => $saved->id, 'status' => 'released']);
        $this->assertEquals(0, Coupon::where('code', 'BADMINTON10')->value('used_count'));
    }

    public function test_stripe_reserves_both_materials_commits_once_and_releases_once(): void
    {
        config(['services.stripe.secret' => 'configured-for-local-contract-test']);
        $line = $this->selection();
        $id = $line['stringing']['variant_id'];
        $before = Inventory::where('variant_id', $id)->value('quantity');
        $this->postJson('/api/v1/cart/items', $line)->assertCreated();
        $data = $this->checkout(['payment_method' => 'stripe']);
        $this->assertDatabaseHas('inventories', ['variant_id' => $id, 'quantity' => $before, 'reserved_quantity' => 2]);
        $order = Order::findOrFail($data['id']);
        $stock = app(InventoryService::class);
        $this->assertTrue($stock->commitReservedForOrder($order));
        $this->assertFalse($stock->commitReservedForOrder($order));
        $this->assertDatabaseHas('inventories', ['variant_id' => $id, 'quantity' => $before - 2, 'reserved_quantity' => 0]);
        $this->assertTrue($stock->releaseForOrder($order));
        $this->assertFalse($stock->releaseForOrder($order));
        $this->assertDatabaseHas('inventories', ['variant_id' => $id, 'quantity' => $before, 'reserved_quantity' => 0]);
    }

    public function test_short_stock_rolls_back_order_coupon_and_outbox_together(): void
    {
        $line = $this->selection();
        $this->postJson('/api/v1/cart/items', $line)->assertCreated();
        $this->postJson('/api/v1/cart/items', array_replace($line, ['stringing' => array_replace($line['stringing'], ['kg' => 11])]))->assertCreated();
        Inventory::where('variant_id', $line['stringing']['variant_id'])->update(['quantity' => 3]);
        $orders = Order::count();
        $emails = EmailDelivery::count();
        $this->postJson('/api/v1/checkout', ['customer_name' => 'Test', 'customer_phone' => '0912345678',
            'shipping_address' => ['line1' => '12 Le Loi', 'city' => 'HCM'], 'payment_method' => 'cod', 'coupon_code' => 'BADMINTON10'])->assertUnprocessable();
        $this->assertSame($orders, Order::count());
        $this->assertSame($emails, EmailDelivery::count());
        $this->assertDatabaseCount('coupon_usages', 0);
    }

    public function test_my_permission_override_controls_other_members_inventory_and_order_apis(): void
    {
        $staff = User::where('username', 'staff')->firstOrFail();
        UserPermissionSetting::create(['user_id' => $staff->id, 'permissions' => []]);
        Sanctum::actingAs($staff);
        $this->postJson('/api/v1/admin/inventory/transactions', [])->assertForbidden();
        $this->getJson('/api/v1/admin/orders')->assertForbidden();
        UserPermissionSetting::where('user_id', $staff->id)->update(['permissions' => ['manage_orders']]);
        $this->getJson('/api/v1/admin/orders')->assertOk();
    }

    public function test_completion_schedules_reminder_and_creates_one_cod_receipt(): void
    {
        $this->postJson('/api/v1/cart/items', $this->selection())->assertCreated();
        $data = $this->checkout();
        $reminder = StringReminder::create(['order_id' => $data['id'], 'enabled' => true, 'sessions' => 3]);
        $order = Order::findOrFail($data['id']);
        $order->update(['status' => 'completed', 'completed_at' => now(), 'payment_status' => 'paid']);
        $order->update(['note' => 'Repeated save']);
        $this->assertNotNull($reminder->fresh()->due_at);
        $this->assertSame(1, $order->payments()->count());
        $this->assertDatabaseHas('email_deliveries', ['event_key' => 'payment:'.$order->payments()->first()->id.':received']);
    }
}
