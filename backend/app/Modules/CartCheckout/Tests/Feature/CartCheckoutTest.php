<?php

namespace App\Modules\CartCheckout\Tests\Feature;

use App\Modules\Authentication\Models\User;
use App\Modules\CartCheckout\Events\OrderPlaced;
use App\Modules\CartCheckout\Models\Cart;
use App\Modules\CartCheckout\Services\CheckoutService;
use App\Modules\CartCheckout\Services\CouponService;
use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Inventory\Models\StockTransaction;
use App\Modules\Orders\Models\Order;
use App\Modules\Promotions\Models\Coupon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class CartCheckoutTest extends TestCase
{
    use RefreshDatabase;

    private ProductVariant $variant;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
        $this->variant = $this->variant('CAU-VC-MA-ong-12-qua'); // 560.000₫, 40 in stock
    }

    // ---- Guest ----

    public function test_guest_can_add_change_remove_and_clear_a_cart(): void
    {
        $token = $this->guestCart(2);
        $cart = $this->as(null, $token)->getJson('/api/v1/cart')->assertOk()
            ->assertJsonPath('cart_token', $token)
            ->assertJsonPath('data.items.0.quantity', 2)
            ->assertJsonPath('data.summary.subtotal', 1120000)
            ->assertJsonPath('data.summary.shipping_fee', 0);
        $id = $cart->json('data.items.0.id');

        $this->as(null, $token)->patchJson("/api/v1/cart/items/$id", ['quantity' => 1])->assertOk()
            ->assertJsonPath('data.summary.shipping_fee', 30000)
            ->assertJsonPath('data.summary.free_shipping_remaining', 440000)
            ->assertJsonPath('data.summary.total', 590000);
        $this->as(null, $token)->deleteJson("/api/v1/cart/items/$id")->assertOk()->assertJsonCount(0, 'data.items');
        $this->guestCart(1, $token);
        $this->as(null, $token)->deleteJson('/api/v1/cart')->assertOk()->assertJsonPath('data.summary.total', 0);
    }

    public function test_viewing_a_cart_writes_nothing_and_invented_tokens_are_replaced(): void
    {
        $token = $this->as(null)->getJson('/api/v1/cart')->assertOk()->json('cart_token');
        $this->assertDatabaseCount('carts', 0);
        $this->as(null, $token)->getJson('/api/v1/cart')->assertJsonPath('cart_token', $token);
        $this->assertNotSame('guessable', $this->as(null, 'guessable')->getJson('/api/v1/cart')->json('cart_token'));
    }

    public function test_guest_must_log_in_to_check_out(): void
    {
        $token = $this->guestCart(1);
        $this->as(null, $token)->getJson('/api/v1/checkout')->assertUnauthorized();
        $this->as(null, $token)->postJson('/api/v1/checkout', $this->form())->assertUnauthorized();
        $this->assertSame(1, Order::count()); // only the seeded one
    }

    public function test_one_guest_cannot_touch_another_guests_line(): void
    {
        $mine = $this->guestCart(1);
        $theirs = $this->guestCart(1);
        $id = $this->as(null, $theirs)->getJson('/api/v1/cart')->json('data.items.0.id');
        $this->as(null, $mine)->patchJson("/api/v1/cart/items/$id", ['quantity' => 5])->assertNotFound();
        $this->as(null, $mine)->deleteJson("/api/v1/cart/items/$id");
        $this->as(null, $theirs)->getJson('/api/v1/cart')->assertJsonPath('data.items.0.quantity', 1);
    }

    // ---- Validation and stock ----

    public function test_quantities_beyond_stock_and_invalid_quantities_are_refused(): void
    {
        $token = $this->guestCart(39);
        $this->add($token, 2)->assertStatus(422)->assertJsonPath('code', 'INSUFFICIENT_STOCK')->assertJsonPath('details.available', 40);
        $id = $this->as(null, $token)->getJson('/api/v1/cart')->assertJsonPath('data.items.0.quantity', 39)->json('data.items.0.id');
        foreach ([0, -1, 1.5, 'abc', 100] as $bad) {
            $this->as(null, $token)->patchJson("/api/v1/cart/items/$id", ['quantity' => $bad])->assertStatus(422);
        }
        $this->as(null, $token)->postJson('/api/v1/cart/items', ['variant_id' => 999999])->assertStatus(422)
            ->assertJsonPath('code', 'VARIANT_UNAVAILABLE');
    }

    public function test_reserved_stock_is_not_sellable(): void
    {
        $this->variant->inventory->update(['quantity' => 5, 'reserved_quantity' => 4]);
        $this->add(null, 2)->assertStatus(422)->assertJsonPath('details.available', 1);
    }

    #[DataProvider('unsellable')]
    public function test_items_no_longer_on_sale_are_flagged_and_block_checkout(string $how): void
    {
        $customer = $this->customer();
        $this->as($customer)->postJson('/api/v1/cart/items', ['variant_id' => $this->variant->id])->assertCreated();
        match ($how) {
            'inactive product' => $this->variant->product->update(['status' => 'inactive']),
            'deleted product' => $this->variant->product->delete(),
            'inactive variant' => $this->variant->update(['is_active' => false]),
            'deleted variant' => $this->variant->delete(),
        };
        $this->as($customer)->getJson('/api/v1/cart')->assertOk()
            ->assertJsonPath('data.items.0.issue', 'unavailable')->assertJsonPath('data.summary.total', 0);
        $this->as($customer)->postJson('/api/v1/checkout', $this->form())->assertStatus(409)->assertJsonPath('code', 'CART_CHANGED');
        $this->add(null, 1)->assertStatus(422);
    }

    public static function unsellable(): array
    {
        return array_map(fn ($how) => [$how], ['inactive product', 'deleted product', 'inactive variant', 'deleted variant']);
    }

    // ---- Merge at login ----

    public function test_guest_cart_moves_into_the_account_exactly_once(): void
    {
        $customer = $this->customer();
        $this->as($customer)->postJson('/api/v1/cart/items', ['variant_id' => $this->variant->id, 'quantity' => 1]);
        $token = $this->guestCart(2);
        $grip = $this->variant('PK-YX-AC102-one-size');
        $this->as(null, $token)->postJson('/api/v1/cart/items', ['variant_id' => $grip->id])->assertCreated();

        $this->as($customer, $token)->getJson('/api/v1/cart')->assertOk()
            ->assertJsonPath('merged_lines', 2)->assertJsonPath('cart_token', null)
            ->assertJsonPath('data.items.0.quantity', 3)->assertJsonPath('data.items.1.quantity', 1);
        $this->as($customer, $token)->getJson('/api/v1/cart')
            ->assertJsonPath('merged_lines', 0)->assertJsonPath('data.items.0.quantity', 3);
        $this->as(null, $token)->getJson('/api/v1/cart')->assertJsonCount(0, 'data.items');
        $this->as($this->customer(), $token)->getJson('/api/v1/cart')->assertJsonCount(0, 'data.items');
        $this->assertSame(1, Cart::count());
    }

    public function test_merge_beyond_stock_is_flagged_instead_of_silently_cut(): void
    {
        $customer = $this->customer();
        $this->as($customer)->postJson('/api/v1/cart/items', ['variant_id' => $this->variant->id, 'quantity' => 30]);
        $this->as($customer, $this->guestCart(20))->getJson('/api/v1/cart')
            ->assertJsonPath('data.items.0.quantity', 50)
            ->assertJsonPath('data.items.0.issue', 'insufficient_stock')
            ->assertJsonPath('data.items.0.max_quantity', 40);
        $this->as($customer)->postJson('/api/v1/checkout', $this->form())->assertStatus(409)->assertJsonPath('details.0.available', 40);
    }

    // ---- Staff and locked accounts ----

    public function test_admin_and_employee_cannot_shop_and_do_not_absorb_a_guest_cart(): void
    {
        $token = $this->guestCart(1);
        foreach (['admin', 'staff'] as $username) {
            $staff = User::where('username', $username)->firstOrFail();
            $this->as($staff, $token)->getJson('/api/v1/cart')->assertOk()->assertJsonCount(0, 'data.items');
            $this->as($staff, $token)->postJson('/api/v1/cart/items', ['variant_id' => $this->variant->id])
                ->assertForbidden()->assertJsonPath('code', 'CUSTOMER_ONLY');
            $this->as($staff, $token)->deleteJson('/api/v1/cart')->assertForbidden();
            $this->as($staff, $token)->getJson('/api/v1/checkout')->assertForbidden();
            $this->as($staff, $token)->postJson('/api/v1/checkout', $this->form())->assertForbidden();
        }
        $this->as(null, $token)->getJson('/api/v1/cart')->assertJsonCount(1, 'data.items');
        $this->assertSame(1, Order::count());
    }

    public function test_locked_customer_is_refused_even_with_a_live_token(): void
    {
        $customer = $this->customerWithCart();
        $customer->update(['status' => 'locked']);
        $this->as($customer)->getJson('/api/v1/cart')->assertForbidden();
        $this->as($customer)->postJson('/api/v1/checkout', $this->form())->assertForbidden()->assertJsonPath('code', 'ACCOUNT_LOCKED');
    }

    // ---- Checkout ----

    public function test_checkout_creates_the_order_takes_stock_and_is_visible_to_the_right_actors(): void
    {
        Event::fake([OrderPlaced::class]);
        $customer = $this->customerWithCart(2);
        $response = $this->as($customer)->postJson('/api/v1/checkout', $this->form(['customer_phone' => '+84 901 234 567', 'expected_total' => 1120000]))
            ->assertCreated()
            ->assertJsonPath('data.customer_phone', '0901234567')
            ->assertJsonPath('data.status', 'pending')->assertJsonPath('data.payment_status', 'unpaid')
            ->assertJsonPath('data.items.0.quantity', 2);
        $id = $response->json('data.id');

        $order = Order::findOrFail($id);
        $this->assertSame($customer->id, $order->user_id);
        $this->assertEquals([1120000, 0, 0, 1120000], [$order->subtotal, $order->discount_amount, $order->shipping_fee, $order->total]);
        $this->assertSame(38, $this->stock());
        $this->assertSame(-2, StockTransaction::where('reference_id', $id)->where('type', 'sale')->sole()->quantity);
        $this->as($customer)->getJson('/api/v1/cart')->assertJsonCount(0, 'data.items');
        Event::assertDispatchedTimes(OrderPlaced::class, 1);

        $this->as($customer)->getJson("/api/v1/my/orders/$id")->assertOk();
        $this->as($this->customer())->getJson("/api/v1/my/orders/$id")->assertNotFound();
        $this->as(null)->getJson("/api/v1/my/orders/$id")->assertUnauthorized();
        foreach (['admin', 'staff'] as $username) {
            $this->as(User::where('username', $username)->first())->getJson("/api/v1/admin/orders/$id")
                ->assertOk()->assertJsonPath('data.code', $order->code);
        }
    }

    public function test_prices_and_items_sent_by_the_browser_are_ignored(): void
    {
        $customer = $this->customerWithCart(1);
        $this->as($customer)->postJson('/api/v1/checkout', $this->form([
            'total' => 1, 'subtotal' => 1, 'discount_amount' => 999999, 'shipping_fee' => 0, 'payment_status' => 'paid', 'status' => 'completed',
            'items' => [['variant_id' => $this->variant->id, 'quantity' => 1, 'unit_price' => 1]],
        ]))->assertCreated()->assertJsonPath('data.total', '590000.00')->assertJsonPath('data.payment_status', 'unpaid')->assertJsonPath('data.status', 'pending');
    }

    public function test_price_change_is_shown_and_must_be_confirmed(): void
    {
        $customer = $this->customerWithCart(1);
        $this->variant->update(['price' => 600000]);
        $this->as($customer)->getJson('/api/v1/cart')
            ->assertJsonPath('data.items.0.unit_price', 600000)->assertJsonPath('data.items.0.previous_price', 560000);
        $this->as($customer)->postJson('/api/v1/checkout', $this->form(['expected_total' => 590000]))
            ->assertStatus(409)->assertJsonPath('code', 'TOTAL_CHANGED')->assertJsonPath('details.total', 630000);
        $this->assertSame(40, $this->stock());
        $this->as($customer)->postJson('/api/v1/checkout', $this->form(['expected_total' => 630000]))->assertCreated();
    }

    public function test_repeating_the_same_checkout_returns_the_same_order(): void
    {
        $customer = $this->customerWithCart(1);
        $key = (string) Str::uuid();
        $first = $this->as($customer)->postJson('/api/v1/checkout', $this->form(), ['Idempotency-Key' => $key])->assertCreated()->json('data.id');
        $again = $this->as($customer)->postJson('/api/v1/checkout', $this->form(), ['Idempotency-Key' => $key])->assertOk()->json('data.id');
        $this->assertSame($first, $again);
        $this->assertSame(39, $this->stock());
        $this->as($customer)->postJson('/api/v1/checkout', $this->form())->assertStatus(422)->assertJsonPath('code', 'CART_EMPTY');
        // The key belongs to one customer: someone else reusing it does not see this order.
        $this->as($this->customerWithCart(1))->postJson('/api/v1/checkout', $this->form(), ['Idempotency-Key' => $key])->assertCreated();
    }

    public function test_stock_sold_to_someone_else_blocks_checkout_without_side_effects(): void
    {
        $customer = $this->customerWithCart(3);
        $this->variant->inventory->update(['quantity' => 2]);
        $this->as($customer)->postJson('/api/v1/checkout', $this->form(['coupon_code' => 'BADMINTON10']))
            ->assertStatus(409)->assertJsonPath('details.0.available', 2);
        $this->assertSame(2, $this->stock());
        $this->assertSame(1, Order::count());
        $this->assertSame(0, Coupon::first()->used_count);
        $this->as($customer)->getJson('/api/v1/cart')->assertJsonPath('data.items.0.quantity', 3);
    }

    public function test_invalid_checkout_forms_are_refused(): void
    {
        $customer = $this->customerWithCart(1);
        foreach ([
            ['customer_name' => ''], ['customer_phone' => '12345'], ['customer_email' => 'nope'], ['shipping_address' => ['line1' => 'x']],
            ['payment_method' => 'bank_transfer'], ['payment_method' => 'stripe'], ['note' => str_repeat('a', 501)],
        ] as $bad) {
            $this->as($customer)->postJson('/api/v1/checkout', $this->form($bad))->assertStatus(422);
        }
        $this->assertSame(1, Order::count());
    }

    // ---- Coupons ----

    public function test_coupon_is_previewed_applied_counted_and_returned_on_cancel(): void
    {
        $customer = $this->customerWithCart(1);
        $this->as($customer)->getJson('/api/v1/checkout?coupon_code=badminton10')->assertOk()
            ->assertJsonPath('data.coupon.valid', true)->assertJsonPath('data.coupon.code', 'BADMINTON10')
            ->assertJsonPath('data.cart.summary.discount', 56000)->assertJsonPath('data.cart.summary.total', 534000);
        $id = $this->as($customer)->postJson('/api/v1/checkout', $this->form(['coupon_code' => 'badminton10', 'expected_total' => 534000]))
            ->assertCreated()->assertJsonPath('data.coupon_code', 'BADMINTON10')->json('data.id');
        $this->assertSame([1, 1, 39], [Coupon::first()->used_count, Coupon::first()->promotion->used_count, $this->stock()]);

        $this->as($this->customer())->postJson("/api/v1/my/orders/$id/cancel")->assertNotFound();
        $this->as($customer)->postJson("/api/v1/my/orders/$id/cancel")->assertOk();
        $this->as($customer)->postJson("/api/v1/my/orders/$id/cancel")->assertStatus(422);
        $this->assertSame([0, 0, 40], [Coupon::first()->used_count, Coupon::first()->promotion->used_count, $this->stock()]);
    }

    public function test_releasing_an_order_twice_returns_stock_and_coupon_use_once(): void
    {
        Coupon::first()->update(['used_count' => 5]); // Uses that belong to other customers' orders.
        Coupon::first()->promotion->update(['used_count' => 5]);
        $id = $this->as($this->customerWithCart(1))->postJson('/api/v1/checkout', $this->form(['coupon_code' => 'BADMINTON10']))
            ->assertCreated()->json('data.id');
        $this->assertSame([6, 6, 39], [Coupon::first()->used_count, Coupon::first()->promotion->used_count, $this->stock()]);

        // M05 calls this directly when a payment expires, and its webhook can arrive more than once.
        foreach (range(1, 3) as $ignored) {
            app(CheckoutService::class)->release(Order::find($id), null);
        }
        $this->assertSame([5, 5, 40], [Coupon::first()->used_count, Coupon::first()->promotion->used_count, $this->stock()]);
    }

    public function test_each_account_uses_a_coupon_once_unless_the_order_was_cancelled(): void
    {
        Coupon::first()->promotion->conditions()->delete(); // An ordinary code, open to returning customers.
        $customer = $this->customerWithCart(1);
        $first = $this->as($customer)->postJson('/api/v1/checkout', $this->form(['coupon_code' => 'BADMINTON10']))->assertCreated()->json('data.id');

        $this->as($customer)->postJson('/api/v1/cart/items', ['variant_id' => $this->variant->id])->assertCreated();
        $this->as($customer)->getJson('/api/v1/checkout?coupon_code=badminton10')->assertOk()
            ->assertJsonPath('data.coupon.valid', false)->assertJsonPath('data.cart.summary.discount', 0);
        $refused = $this->as($customer)->postJson('/api/v1/checkout', $this->form(['coupon_code' => ' badminton10 ']))
            ->assertStatus(422)->assertJsonPath('code', 'COUPON_INVALID');
        $this->assertStringContainsString('đã dùng mã này', $refused->json('message'));
        $this->assertSame(1, Coupon::first()->used_count);

        // Another account still can, and so can this one after cancelling.
        $this->as($this->customerWithCart(1))->postJson('/api/v1/checkout', $this->form(['coupon_code' => 'BADMINTON10']))->assertCreated();
        $this->as($customer)->postJson("/api/v1/my/orders/$first/cancel")->assertOk();
        $this->as($customer)->postJson('/api/v1/checkout', $this->form(['coupon_code' => 'BADMINTON10']))->assertCreated();
    }

    public function test_new_customer_coupon_is_refused_once_the_account_has_an_order(): void
    {
        $this->assertTrue(Coupon::first()->promotion->conditions()->where('condition_type', CouponService::NEW_CUSTOMER)->exists());
        $customer = $this->customerWithCart(1);
        $id = $this->as($customer)->postJson('/api/v1/checkout', $this->form())->assertCreated()->json('data.id'); // no coupon
        $this->as($customer)->postJson('/api/v1/cart/items', ['variant_id' => $this->variant->id])->assertCreated();
        $refused = $this->as($customer)->postJson('/api/v1/checkout', $this->form(['coupon_code' => 'BADMINTON10']))->assertStatus(422);
        $this->assertStringContainsString('khách mới', $refused->json('message'));

        $this->as($customer)->postJson("/api/v1/my/orders/$id/cancel")->assertOk();
        $this->as($customer)->getJson('/api/v1/checkout?coupon_code=BADMINTON10')->assertJsonPath('data.coupon.valid', true);
    }

    public function test_the_last_item_goes_to_whoever_orders_first(): void
    {
        $this->variant->inventory->update(['quantity' => 1]);
        [$first, $second] = [$this->customerWithCart(1), $this->customerWithCart(1)]; // both hold it in the cart
        $this->as($first)->postJson('/api/v1/checkout', $this->form())->assertCreated();
        $lost = $this->as($second)->postJson('/api/v1/checkout', $this->form())
            ->assertStatus(409)->assertJsonPath('code', 'CART_CHANGED')->assertJsonPath('details.0.issue', 'out_of_stock');
        $this->assertStringContainsString('chưa bị trừ tiền', $lost->json('message'));
        $this->assertSame(0, $this->stock());
        $this->assertSame(0, Order::where('user_id', $second->id)->count());
        $this->as($second)->getJson('/api/v1/cart')->assertJsonCount(1, 'data.items');
    }

    public function test_bank_transfer_is_offered_only_with_a_shop_account_and_tells_the_customer_how_to_pay(): void
    {
        $customer = $this->customerWithCart(1);
        $this->as($customer)->getJson('/api/v1/checkout')->assertJsonPath('data.payment_methods.1.id', 'bank_transfer')
            ->assertJsonPath('data.payment_methods.1.available', false);
        config(['bank_transfer' => ['bank' => 'Test Bank', 'account_number' => '0123', 'account_name' => 'SHOP TEST']]);
        $this->as($customer)->getJson('/api/v1/checkout')->assertJsonPath('data.payment_methods.1.available', true);
        $order = $this->as($customer)->postJson('/api/v1/checkout', $this->form(['payment_method' => 'bank_transfer']))->assertCreated()
            ->assertJsonPath('data.payment_status', 'pending')->assertJsonPath('data.bank_transfer.amount', 590000)
            ->assertJsonPath('data.bank_transfer.account_number', '0123');
        $this->assertSame($order->json('data.code'), $order->json('data.bank_transfer.content'));
        $this->assertSame(39, $this->stock());
    }

    #[DataProvider('brokenCoupons')]
    public function test_unusable_coupon_explains_why_and_creates_no_order(string $how, string $message): void
    {
        $customer = $this->customerWithCart(1);
        $coupon = Coupon::first();
        match ($how) {
            'unknown' => $coupon->update(['code' => 'OTHER']),
            'paused' => $coupon->update(['is_active' => false]),
            'early' => $coupon->promotion->update(['starts_at' => now()->addDay()]),
            'expired' => $coupon->promotion->update(['ends_at' => now()->subMinute()]),
            'used up' => $coupon->update(['used_count' => $coupon->usage_limit]),
            'minimum' => $coupon->promotion->update(['min_order_amount' => 2000000]),
        };
        $preview = $this->as($customer)->getJson('/api/v1/checkout?coupon_code=BADMINTON10')->assertOk()->assertJsonPath('data.coupon.valid', false);
        $this->assertStringContainsString($message, $preview->json('data.coupon.message'));
        $this->as($customer)->postJson('/api/v1/checkout', $this->form(['coupon_code' => 'BADMINTON10']))
            ->assertStatus(422)->assertJsonPath('code', 'COUPON_INVALID');
        $this->assertSame(1, Order::count());
    }

    public static function brokenCoupons(): array
    {
        return [
            ['unknown', 'không tồn tại'], ['paused', 'tạm dừng'], ['early', 'chưa đến ngày'],
            ['expired', 'hết hạn'], ['used up', 'hết lượt'], ['minimum', '2.000.000₫'],
        ];
    }

    // ---- Addresses ----

    public function test_saved_address_is_reused_snapshotted_and_private(): void
    {
        $customer = $this->customerWithCart(1);
        $this->as($customer)->postJson('/api/v1/checkout', $this->form(['save_address' => true]))->assertCreated();
        $address = $customer->addresses()->sole();
        $this->assertTrue($address->is_default);

        $this->as($customer)->postJson('/api/v1/cart/items', ['variant_id' => $this->variant->id]);
        $this->as($customer)->getJson('/api/v1/checkout')->assertJsonPath('data.addresses.0.id', $address->id);
        $id = $this->as($customer)->postJson('/api/v1/checkout', ['address_id' => $address->id, 'payment_method' => 'cod'])->assertCreated()->json('data.id');
        $address->update(['line1' => 'Đã chuyển nhà']);
        $this->assertSame('12 Lê Lợi', Order::find($id)->shipping_address['line1']);

        $other = $this->customerWithCart(1);
        $this->as($other)->getJson('/api/v1/checkout')->assertJsonCount(0, 'data.addresses');
        $this->as($other)->postJson('/api/v1/checkout', ['address_id' => $address->id, 'payment_method' => 'cod'])
            ->assertStatus(422)->assertJsonPath('code', 'ADDRESS_NOT_FOUND');
    }

    // ---- Helpers ----

    /** Sends the next request as this account (real Bearer token) or as a guest. */
    private function as(?User $user, ?string $cartToken = null): static
    {
        $this->app['auth']->forgetGuards();
        $this->flushHeaders();
        if ($user) {
            $this->withToken($user->createToken('test')->plainTextToken);
        }

        return $cartToken ? $this->withHeader('X-Cart-Token', $cartToken) : $this;
    }

    private function variant(string $sku): ProductVariant
    {
        return ProductVariant::with(['product', 'inventory'])->where('sku', $sku)->firstOrFail();
    }

    private function customer(): User
    {
        $user = User::factory()->create(['status' => 'active']);
        $user->roles()->attach(User::where('username', 'customer')->first()->roles()->value('roles.id'));

        return $user;
    }

    private function customerWithCart(int $quantity = 1): User
    {
        $customer = $this->customer();
        $this->as($customer)->postJson('/api/v1/cart/items', ['variant_id' => $this->variant->id, 'quantity' => $quantity])->assertCreated();

        return $customer;
    }

    private function add(?string $token, int $quantity): TestResponse
    {
        return $this->as(null, $token)->postJson('/api/v1/cart/items', ['variant_id' => $this->variant->id, 'quantity' => $quantity]);
    }

    private function guestCart(int $quantity, ?string $token = null): string
    {
        return $this->add($token, $quantity)->assertCreated()->json('cart_token');
    }

    private function stock(): int
    {
        return $this->variant->inventory()->value('quantity');
    }

    private function form(array $override = []): array
    {
        return [
            'customer_name' => 'Nguyễn Thị Test', 'customer_phone' => '0901234567',
            'shipping_address' => ['line1' => '12 Lê Lợi', 'ward' => 'Bến Thành', 'city' => 'TP. Hồ Chí Minh'],
            'payment_method' => 'cod', ...$override,
        ];
    }
}
