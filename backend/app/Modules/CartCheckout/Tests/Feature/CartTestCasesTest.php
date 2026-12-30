<?php

namespace App\Modules\CartCheckout\Tests\Feature;

use App\Modules\CartCheckout\Models\Cart;
use App\Modules\CartCheckout\Models\CartItem;
use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Promotions\Models\Coupon;
use App\Modules\Promotions\Models\Promotion;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * Cases from the CART-xxx test case list (docs/features/04-cart-checkout/docs/TEST-CASES.md)
 * that CartCheckoutTest did not already cover. Each test names the case ids it checks.
 */
class CartTestCasesTest extends TestCase
{
    use CartTestHelpers;
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
        $this->variant = $this->variant('CAU-VC-MA-ong-12-qua'); // 560.000₫, 40 in stock
    }

    /** CART-004, 005, 006, 007, 008, 046, 053, 112, 152, 154 */
    public function test_same_variant_adds_up_and_each_size_or_colour_is_its_own_line(): void
    {
        [$m, $l] = [$this->variant('AO-YX-TM-m'), $this->variant('AO-YX-TM-l')]; // 18 L in stock
        $customer = $this->customer();
        $this->as($customer)->postJson('/api/v1/cart/items', ['variant_id' => $m->id, 'quantity' => 2])->assertCreated();
        $this->as($customer)->postJson('/api/v1/cart/items', ['variant_id' => $m->id])->assertCreated();
        $this->as($customer)->postJson('/api/v1/cart/items', ['variant_id' => $l->id])->assertCreated();
        foreach (['GIAY-YX-65Z3-40', 'GIAY-YX-65Z3-41'] as $sku) {
            $this->as($customer)->postJson('/api/v1/cart/items', ['variant_id' => $this->variant($sku)->id])->assertCreated();
        }

        $cart = $this->as($customer)->getJson('/api/v1/cart')->assertOk()->assertJsonCount(4, 'data.items')
            ->assertJsonPath('data.items.0.quantity', 3)->assertJsonPath('data.items.0.variant.color', 'Xanh')
            ->assertJsonPath('data.items.1.quantity', 1)->assertJsonPath('data.items.1.variant.color', 'Đỏ')
            ->assertJsonPath('data.items.2.variant.size', '40')->assertJsonPath('data.items.3.variant.size', '41');
        $cartId = Cart::where('user_id', $customer->id)->sole()->id;
        $this->assertSame(1, CartItem::where(['cart_id' => $cartId, 'variant_id' => $m->id])->count());
        $this->assertDatabaseHas('cart_items', ['cart_id' => $cartId, 'variant_id' => $m->id, 'quantity' => 3]);

        // Stock is per variant: L is limited by its own 18, M is not affected.
        $this->as($customer)->postJson('/api/v1/cart/items', ['variant_id' => $l->id, 'quantity' => 18])
            ->assertStatus(422)->assertJsonPath('details.available', 18);
        $this->as($customer)->postJson('/api/v1/cart/items', ['variant_id' => $m->id, 'quantity' => 10])->assertCreated();

        // Removing the M line leaves the L line and the shoes alone.
        $this->as($customer)->deleteJson('/api/v1/cart/items/'.$cart->json('data.items.0.id'))->assertOk()
            ->assertJsonCount(3, 'data.items')->assertJsonPath('data.items.0.variant_id', $l->id)->assertJsonPath('data.items.0.quantity', 1);
        $this->assertDatabaseMissing('cart_items', ['variant_id' => $m->id]);
    }

    /** CART-009, 155 */
    public function test_out_of_stock_item_cannot_be_added_and_nothing_is_written(): void
    {
        $this->variant->inventory->update(['quantity' => 0]);
        $refused = $this->add(null, 1)->assertStatus(422)->assertJsonPath('code', 'INSUFFICIENT_STOCK');
        $this->assertStringContainsString('đã hết hàng', $refused->json('message'));
        $this->assertDatabaseCount('cart_items', 0);
    }

    /** CART-035, 036, 037, 038, 041, 150, 156 */
    public function test_quantity_can_reach_stock_but_not_go_past_it(): void
    {
        $token = $this->guestCart(1);
        $id = $this->as(null, $token)->getJson('/api/v1/cart')->json('data.items.0.id');
        foreach ([39, 40, 1, 40] as $quantity) {
            $this->as(null, $token)->patchJson("/api/v1/cart/items/$id", ['quantity' => $quantity])->assertOk()
                ->assertJsonPath('data.items.0.quantity', $quantity);
            $this->assertDatabaseHas('cart_items', ['id' => $id, 'quantity' => $quantity]);
        }
        $this->as(null, $token)->patchJson("/api/v1/cart/items/$id", ['quantity' => 41])->assertStatus(422)
            ->assertJsonPath('code', 'INSUFFICIENT_STOCK');
        $this->add($token, 1)->assertStatus(422);
        $this->assertDatabaseHas('cart_items', ['id' => $id, 'quantity' => 40]);
        $this->as(null, $token)->getJson('/api/v1/cart')->assertJsonPath('data.items.0.max_quantity', 40);
    }

    /** CART-039 */
    public function test_a_line_holds_at_most_99_even_when_stock_is_larger(): void
    {
        $grip = $this->variant('PK-YX-AC102-one-size'); // 100 in stock
        $token = $this->as(null)->postJson('/api/v1/cart/items', ['variant_id' => $grip->id, 'quantity' => 99])->assertCreated()->json('cart_token');
        $id = $this->as(null, $token)->getJson('/api/v1/cart')->json('data.items.0.id');
        $refused = $this->as(null, $token)->postJson('/api/v1/cart/items', ['variant_id' => $grip->id])->assertStatus(422);
        $this->assertStringContainsString('tối đa 99', $refused->json('message'));
        foreach ([100, 2147483648, '1e9'] as $bad) {
            $this->as(null, $token)->patchJson("/api/v1/cart/items/$id", ['quantity' => $bad])->assertStatus(422);
        }
        $this->assertDatabaseHas('cart_items', ['id' => $id, 'quantity' => 99]);
    }

    /** CART-136, 137, 138, 153 */
    public function test_a_customer_cannot_see_or_change_another_customers_cart(): void
    {
        $a = $this->customerWithCart(1);
        $b = $this->customerWithCart(2);
        $theirLine = $this->as($b)->getJson('/api/v1/cart')->json('data.items.0.id');

        $mine = $this->as($a)->getJson('/api/v1/cart')->assertJsonCount(1, 'data.items')->assertJsonPath('data.items.0.quantity', 1);
        $this->assertNotSame($theirLine, $mine->json('data.items.0.id'));
        $this->as($a)->patchJson("/api/v1/cart/items/$theirLine", ['quantity' => 5])->assertNotFound()->assertJsonPath('code', 'ITEM_NOT_FOUND');
        $this->as($a)->deleteJson("/api/v1/cart/items/$theirLine")->assertOk();
        $this->as($a)->deleteJson('/api/v1/cart')->assertOk();

        $this->as($b)->getJson('/api/v1/cart')->assertJsonPath('data.items.0.quantity', 2);
        $this->assertSame(Cart::where('user_id', $b->id)->sole()->id, CartItem::findOrFail($theirLine)->cart_id);
    }

    /** CART-067, 068, 070, 071, 072, 074, 078, 080 */
    public function test_totals_follow_every_change(): void
    {
        $customer = $this->customer();
        $grip = $this->variant('PK-YX-AC102-one-size'); // 120.000₫
        $this->as($customer)->postJson('/api/v1/cart/items', ['variant_id' => $this->variant->id, 'quantity' => 2]);
        $cart = $this->as($customer)->postJson('/api/v1/cart/items', ['variant_id' => $grip->id, 'quantity' => 3])
            ->assertJsonPath('data.items.0.line_total', 1120000)->assertJsonPath('data.items.1.line_total', 360000)
            ->assertJsonPath('data.summary.subtotal', 1480000)->assertJsonPath('data.summary.shipping_fee', 0)
            ->assertJsonPath('data.summary.total', 1480000)->assertJsonPath('data.summary.item_count', 5);
        [$shuttleLine, $gripLine] = [$cart->json('data.items.0.id'), $cart->json('data.items.1.id')];

        $this->as($customer)->patchJson("/api/v1/cart/items/$gripLine", ['quantity' => 4])->assertJsonPath('data.summary.total', 1600000);
        $this->as($customer)->patchJson("/api/v1/cart/items/$gripLine", ['quantity' => 1])->assertJsonPath('data.summary.total', 1240000);
        // Below 1.000.000₫ the 30.000₫ shipping fee comes back.
        $this->as($customer)->deleteJson("/api/v1/cart/items/$shuttleLine")
            ->assertJsonPath('data.summary.subtotal', 120000)->assertJsonPath('data.summary.shipping_fee', 30000)
            ->assertJsonPath('data.summary.total', 150000);
        $this->as($customer)->deleteJson('/api/v1/cart')->assertJsonPath('data.summary.subtotal', 0)
            ->assertJsonPath('data.summary.shipping_fee', 0)->assertJsonPath('data.summary.total', 0);
    }

    /** CART-077 */
    public function test_amounts_are_rounded_to_whole_dong(): void
    {
        $this->variant->update(['price' => 333333.40]);
        $customer = $this->customerWithCart(1);
        $this->as($customer)->getJson('/api/v1/cart')->assertJsonPath('data.items.0.unit_price', 333333);
        Coupon::where('code', 'BADMINTON10')->firstOrFail()->promotion->update(['min_order_amount' => 0]);
        // 10% of 333.333 is 33.333,3: the customer sees and pays whole dong.
        $this->as($customer)->getJson('/api/v1/checkout?coupon_code=BADMINTON10')
            ->assertJsonPath('data.cart.summary.discount', 33333)->assertJsonPath('data.cart.summary.total', 330000);
        $this->as($customer)->postJson('/api/v1/checkout', $this->form(['coupon_code' => 'BADMINTON10', 'expected_total' => 330000]))
            ->assertCreated()->assertJsonPath('data.total', '330000.00');
    }

    /** CART-086, 087, 088, 089 */
    public function test_a_customer_can_order_part_of_the_cart_and_keep_the_rest(): void
    {
        $customer = $this->customerWithCart(1);
        $other = ProductVariant::whereKeyNot($this->variant->id)->where('is_active', true)
            ->whereHas('product', fn ($query) => $query->where('status', 'active')->whereKeyNot($this->variant->product_id))
            ->whereHas('inventory', fn ($query) => $query->where('quantity', '>', 5))->firstOrFail();
        $this->as($customer)->postJson('/api/v1/cart/items', ['variant_id' => $other->id, 'quantity' => 2])->assertCreated();
        $price = (int) $this->variant->price;
        $chosen = ['variant_ids' => [$this->variant->id]];

        // A sold out line that was not chosen does not hold up the others.
        $other->inventory->update(['quantity' => 0]);
        $preview = $this->as($customer)->getJson('/api/v1/checkout?'.http_build_query($chosen))->assertOk()
            ->assertJsonCount(1, 'data.cart.items')->assertJsonPath('data.cart.summary.subtotal', $price)
            ->assertJsonPath('data.cart.summary.has_issues', false);
        $this->as($customer)->postJson('/api/v1/checkout', $this->form(['expected_total' => $preview->json('data.cart.summary.total')]))
            ->assertConflict()->assertJsonPath('code', 'CART_CHANGED');
        $this->as($customer)->postJson('/api/v1/checkout', $this->form([...$chosen, 'expected_total' => $preview->json('data.cart.summary.total')]))
            ->assertCreated()->assertJsonCount(1, 'data.items')->assertJsonPath('data.items.0.variant_id', $this->variant->id);

        $this->as($customer)->getJson('/api/v1/cart')->assertJsonCount(1, 'data.items')
            ->assertJsonPath('data.items.0.variant_id', $other->id)->assertJsonPath('data.items.0.quantity', 2);
        $this->as($customer)->postJson('/api/v1/checkout', $this->form($chosen))->assertUnprocessable()->assertJsonPath('code', 'CART_EMPTY');
        foreach ([[], ['x'], [0], 'all'] as $wrong) {
            $this->as($customer)->postJson('/api/v1/checkout', $this->form(['variant_ids' => $wrong]))->assertUnprocessable();
        }
    }

    public function test_coupon_minimum_is_inclusive(): void
    {
        $customer = $this->customerWithCart(1); // subtotal 560.000₫
        $promotion = Coupon::where('code', 'BADMINTON10')->firstOrFail()->promotion;
        foreach ([500000, 560000] as $minimum) {
            $promotion->update(['min_order_amount' => $minimum]);
            $this->as($customer)->getJson('/api/v1/checkout?coupon_code=BADMINTON10')
                ->assertJsonPath('data.coupon.valid', true)->assertJsonPath('data.cart.summary.discount', 56000);
        }
        $promotion->update(['min_order_amount' => 560001]);
        $preview = $this->as($customer)->getJson('/api/v1/checkout?coupon_code=BADMINTON10')
            ->assertJsonPath('data.coupon.valid', false)->assertJsonPath('data.cart.summary.discount', 0);
        $this->assertStringContainsString('560.001₫', $preview->json('data.coupon.message'));
    }

    /** CART-090, 091, 105 */
    public function test_fixed_amount_coupon_and_a_discount_never_exceeds_the_goods(): void
    {
        $customer = $this->customerWithCart(1);
        $promotion = Coupon::where('code', 'BADMINTON10')->firstOrFail()->promotion;
        $promotion->update(['type' => 'fixed', 'value' => 50000]);
        $this->as($customer)->getJson('/api/v1/checkout?coupon_code=BADMINTON10')
            ->assertJsonPath('data.cart.summary.discount', 50000)->assertJsonPath('data.cart.summary.total', 540000);

        $promotion->update(['value' => 10000000]);
        $this->as($customer)->getJson('/api/v1/checkout?coupon_code=BADMINTON10')
            ->assertJsonPath('data.cart.summary.discount', 560000)->assertJsonPath('data.cart.summary.total', 30000);
        $this->as($customer)->postJson('/api/v1/checkout', $this->form(['coupon_code' => 'BADMINTON10']))
            ->assertCreated()->assertJsonPath('data.total', '30000.00');
    }

    /** CART-100, 101, FLOW-04 */
    public function test_coupon_is_rechecked_when_the_cart_shrinks_below_the_minimum(): void
    {
        $customer = $this->customerWithCart(1);
        $grip = $this->variant('PK-YX-AC102-one-size');
        $cart = $this->as($customer)->postJson('/api/v1/cart/items', ['variant_id' => $grip->id])->assertCreated();
        $this->as($customer)->getJson('/api/v1/checkout?coupon_code=BADMINTON10')
            ->assertJsonPath('data.coupon.valid', true)->assertJsonPath('data.cart.summary.discount', 68000);

        $this->as($customer)->deleteJson('/api/v1/cart/items/'.$cart->json('data.items.0.id'))->assertOk();
        $this->as($customer)->getJson('/api/v1/checkout?coupon_code=BADMINTON10')
            ->assertJsonPath('data.coupon.valid', false)->assertJsonPath('data.cart.summary.discount', 0)
            ->assertJsonPath('data.cart.summary.total', 150000);
        $this->as($customer)->postJson('/api/v1/checkout', $this->form(['coupon_code' => 'BADMINTON10']))
            ->assertStatus(422)->assertJsonPath('code', 'COUPON_INVALID');
        $this->as($customer)->getJson('/api/v1/cart')->assertJsonCount(1, 'data.items');
    }

    /** CART-102, 103, 104, 106, 147, 148 */
    public function test_coupon_input_is_trimmed_case_blind_and_never_run_as_code(): void
    {
        $couponCount = Coupon::count();
        $promotionCount = Promotion::count();
        $customer = $this->customerWithCart(1);
        foreach ([' badminton10 ', 'BaDmInToN10'] as $typed) {
            $this->as($customer)->getJson('/api/v1/checkout?'.http_build_query(['coupon_code' => $typed]))
                ->assertJsonPath('data.coupon.valid', true)->assertJsonPath('data.coupon.code', 'BADMINTON10');
        }
        $this->as($customer)->getJson('/api/v1/checkout?coupon_code=')
            ->assertJsonPath('data.coupon', null)->assertJsonPath('data.cart.summary.discount', 0);

        foreach (["' OR 1=1 --", 'BADMINTON10\'; DROP TABLE coupons; --', '<script>alert(1)</script>'] as $hostile) {
            $preview = $this->as($customer)->getJson('/api/v1/checkout?'.http_build_query(['coupon_code' => $hostile]))
                ->assertOk()->assertJsonPath('data.coupon.valid', false);
            $this->assertSame('Mã giảm giá không tồn tại.', $preview->json('data.coupon.message'));
            $this->as($customer)->postJson('/api/v1/checkout', $this->form(['coupon_code' => $hostile]))->assertStatus(422);
        }
        $this->assertSame([$couponCount, 0], [Coupon::count(), Coupon::where('code', 'BADMINTON10')->firstOrFail()->used_count]);
        $this->assertSame($promotionCount, Promotion::count());

        // An empty cart takes no coupon and places no order.
        $empty = $this->customer();
        $this->as($empty)->getJson('/api/v1/checkout?coupon_code=BADMINTON10')->assertJsonPath('data.coupon.valid', false);
        $this->as($empty)->postJson('/api/v1/checkout', $this->form(['coupon_code' => 'BADMINTON10']))
            ->assertStatus(422)->assertJsonPath('code', 'CART_EMPTY');
    }

    /** CART-122, 145, 146 */
    public function test_a_missing_forged_or_revoked_token_cannot_check_out_or_reach_the_account_cart(): void
    {
        $customer = $this->customerWithCart(1);
        $revoked = $customer->createToken('logged-out')->plainTextToken;
        $customer->tokens()->where('name', 'logged-out')->delete();

        foreach ([null, '1|forged-token', $revoked] as $token) {
            $this->app['auth']->forgetGuards();
            $this->flushHeaders();
            if ($token) {
                $this->withToken($token);
            }
            $this->getJson('/api/v1/checkout')->assertUnauthorized();
            $this->postJson('/api/v1/checkout', $this->form())->assertUnauthorized();
            // The cart is public, so the request is served as a guest with an empty cart, never the account's.
            $this->getJson('/api/v1/cart')->assertOk()->assertJsonCount(0, 'data.items');
        }
        $this->as($customer)->getJson('/api/v1/cart')->assertJsonCount(1, 'data.items');
    }

    /** CART-115, 116, 117, 118, FLOW-07 */
    public function test_the_account_cart_survives_logout_and_never_shows_in_another_account(): void
    {
        $a = $this->customerWithCart(2);
        $a->tokens()->delete(); // logout on every device
        $this->as($a)->getJson('/api/v1/cart')->assertJsonPath('data.items.0.quantity', 2); // log in again, elsewhere
        $this->as($this->customer())->getJson('/api/v1/cart')->assertJsonCount(0, 'data.items');
    }

    /** CART-024, 108, 109, 110, 127, 128, 132, 133, 157, FLOW-06 */
    public function test_stock_changes_while_in_the_cart_are_shown_and_checkout_waits_for_a_fix(): void
    {
        $customer = $this->customerWithCart(3);
        $this->variant->inventory->update(['quantity' => 0]);
        $this->as($customer)->getJson('/api/v1/cart')->assertJsonPath('data.items.0.issue', 'out_of_stock')
            ->assertJsonPath('data.summary.total', 0)->assertJsonPath('data.summary.has_issues', true);
        $this->as($customer)->postJson('/api/v1/checkout', $this->form())->assertStatus(409);

        $this->variant->inventory->update(['quantity' => 2]);
        $line = $this->as($customer)->getJson('/api/v1/cart')->assertJsonPath('data.items.0.issue', 'insufficient_stock')
            ->assertJsonPath('data.items.0.max_quantity', 2)->json('data.items.0.id');
        $this->as($customer)->postJson('/api/v1/checkout', $this->form())->assertStatus(409)->assertJsonPath('code', 'CART_CHANGED');
        $this->assertDatabaseHas('cart_items', ['id' => $line, 'quantity' => 3]); // a failed checkout keeps the cart

        $this->as($customer)->patchJson("/api/v1/cart/items/$line", ['quantity' => 2])->assertJsonPath('data.items.0.issue', null);
        $this->as($customer)->postJson('/api/v1/checkout', $this->form())->assertCreated()->assertJsonPath('data.items.0.quantity', 2);
        $this->assertSame(0, $this->stock());
        $this->assertDatabaseMissing('cart_items', ['id' => $line]);
    }
}
