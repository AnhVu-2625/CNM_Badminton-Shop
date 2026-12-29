<?php

namespace App\Modules\Payments\Tests\Feature;

use App\Modules\Authentication\Models\User;
use App\Modules\Catalog\Models\Brand;
use App\Modules\Catalog\Models\Category;
use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Inventory\Models\Inventory;
use App\Modules\Inventory\Models\StockTransaction;
use App\Modules\Orders\Models\Order;
use App\Modules\Orders\Models\OrderItem;
use App\Modules\Payments\Models\Payment;
use App\Modules\Payments\Services\StripeGateway;
use App\Modules\Payments\Services\StripeGatewayInterface;
use App\Modules\Promotions\Models\Coupon;
use App\Modules\Promotions\Models\Promotion;
use App\Modules\Promotions\Services\CouponCalculator;
use App\Modules\UserManagement\Database\Seeders\RolePermissionSeeder;
use App\Modules\UserManagement\Models\Permission;
use App\Modules\UserManagement\Models\Role;
use App\Modules\UserManagement\Models\UserPermissionSetting;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PaymentModuleTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private User $employee;

    private User $employeeNoOrderPerm;

    private User $customer;

    private User $otherCustomer;

    private ProductVariant $variant;

    private Inventory $inventory;

    private string $webhookSecret = 'whsec_test_badminton_shop_secret';

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
        config(['services.stripe.webhook_secret' => $this->webhookSecret]);

        $this->admin = $this->makeUserWithRole('ADMIN');
        $this->employee = $this->makeUserWithRole('EMPLOYEE');
        $this->customer = $this->makeUserWithRole('CUSTOMER');
        $this->otherCustomer = $this->makeUserWithRole('CUSTOMER');

        $empRole = Role::where('name', 'EMPLOYEE')->first();
        $empRole->permissions()->detach(Permission::where('name', 'manage_orders')->value('id'));
        $orderStaffRole = Role::create(['name' => 'ORDER_STAFF', 'display_name' => 'Order Staff']);
        $orderStaffRole->permissions()->sync([Permission::where('name', 'manage_orders')->value('id')]);
        $this->employeeNoOrderPerm = User::factory()->create(['status' => 'active']);
        $this->employee->roles()->sync([$empRole->id, $orderStaffRole->id]);
        UserPermissionSetting::create(['user_id' => $this->employee->id, 'permissions' => ['manage_orders']]);
        $this->employeeNoOrderPerm->roles()->sync([$empRole->id]);

        $cat = Category::create(['name' => 'Vợt', 'slug' => 'vot', 'is_active' => true]);
        $brand = Brand::create(['name' => 'Yonex', 'slug' => 'yonex', 'is_active' => true]);
        $product = Product::create([
            'category_id' => $cat->id,
            'brand_id' => $brand->id,
            'name' => 'Yonex Nanoflare Test',
            'slug' => 'yonex-nanoflare-test',
            'sku' => 'VOT-NF',
            'base_price' => 2500000,
            'status' => 'active',
        ]);
        $this->variant = ProductVariant::create([
            'product_id' => $product->id,
            'name' => '4U G5',
            'sku' => 'VOT-NF-4U',
            'price' => 2500000,
            'is_active' => true,
        ]);
        $this->inventory = Inventory::create([
            'variant_id' => $this->variant->id,
            'quantity' => 10,
            'reserved_quantity' => 0,
            'min_stock' => 5,
        ]);

        $this->bindFakeStripeGateway();
    }

    public function test_actor_authorization_across_guest_customer_employee_and_admin(): void
    {
        $order = $this->createOrder($this->customer->id, 'ORD-AUTH-1', 'stripe', 2500000, 1);

        $this->postJson("/api/v1/payments/orders/{$order->id}/stripe-session")->assertUnauthorized();
        $this->getJson("/api/v1/payments/orders/{$order->id}")->assertUnauthorized();
        $this->getJson('/api/v1/admin/payments')->assertUnauthorized();
        $this->postJson("/api/v1/admin/payments/orders/{$order->id}/refund", ['reason' => 'Test'])->assertUnauthorized();

        Sanctum::actingAs($this->otherCustomer);
        $this->postJson("/api/v1/payments/orders/{$order->id}/stripe-session")->assertForbidden();
        $this->getJson("/api/v1/payments/orders/{$order->id}")->assertForbidden();
        $this->getJson('/api/v1/admin/payments')->assertForbidden();

        Sanctum::actingAs($this->employee);
        $this->postJson("/api/v1/payments/orders/{$order->id}/stripe-session")->assertForbidden();
        $this->postJson("/api/v1/admin/payments/orders/{$order->id}/refund", ['reason' => 'Test'])->assertForbidden();
        $this->getJson('/api/v1/admin/payments')->assertOk();

        Sanctum::actingAs($this->admin);
        $this->postJson("/api/v1/payments/orders/{$order->id}/stripe-session")->assertForbidden();
    }

    public function test_stripe_session_and_webhook_signature_deduplication_and_out_of_order_guards(): void
    {
        $order = $this->createOrder($this->customer->id, 'ORD-STR-100', 'stripe', 2500000, 2);

        Sanctum::actingAs($this->customer);
        $sessionRes = $this->postJson("/api/v1/payments/orders/{$order->id}/stripe-session")
            ->assertCreated()
            ->assertJsonPath('data.session_id', 'cs_test_session_1');

        $paymentId = $sessionRes->json('data.payment_id');
        $this->assertSame(10, $this->inventory->fresh()->quantity);
        $this->assertSame(2, $this->inventory->fresh()->reserved_quantity);

        // 1. Invalid webhook signature must be rejected (400)
        $completedPayload = json_encode([
            'id' => 'evt_completed_1',
            'type' => 'checkout.session.completed',
            'data' => [
                'object' => [
                    'id' => 'cs_test_session_1',
                    'object' => 'checkout.session',
                    'payment_intent' => 'pi_test_1',
                    'currency' => 'vnd',
                    'amount_total' => 5000000,
                    'metadata' => ['order_id' => (string) $order->id],
                ],
            ],
        ]);
        $this->postJsonRaw('/api/v1/payments/stripe/webhook', $completedPayload, 't=123,v1=invalid_sig')
            ->assertStatus(400);

        $this->assertSame('pending', $order->fresh()->payment_status);

        // 2. Valid webhook marks paid, confirms order, commits reserved inventory
        $sig = $this->signStripePayload($completedPayload);
        $this->postJsonRaw('/api/v1/payments/stripe/webhook', $completedPayload, $sig)
            ->assertOk()
            ->assertJsonPath('data.status', 'processed');

        $order->refresh();
        $payment = Payment::findOrFail($paymentId);
        $this->assertSame('paid', $payment->status);
        $this->assertSame('pi_test_1', $payment->provider_payment_intent_id);
        $this->assertSame('paid', $order->payment_status);
        $this->assertSame('confirmed', $order->status);
        $this->assertSame(8, $this->inventory->fresh()->quantity);
        $this->assertSame(0, $this->inventory->fresh()->reserved_quantity);

        // 3. Duplicate webhook with same event.id is ignored and never double-deducts stock
        $this->postJsonRaw('/api/v1/payments/stripe/webhook', $completedPayload, $sig)
            ->assertOk()
            ->assertJsonPath('data.duplicate', true)
            ->assertJsonPath('data.status', 'ignored');
        $this->assertSame(8, $this->inventory->fresh()->quantity);
        $this->assertSame(1, StockTransaction::where('reference_type', 'order')->where('reference_id', $order->id)->count());

        // 4. Out-of-order failed/expired event arriving after paid must be ignored
        $lateFailPayload = json_encode([
            'id' => 'evt_late_fail_1',
            'type' => 'checkout.session.expired',
            'data' => [
                'object' => [
                    'id' => 'cs_test_session_1',
                    'object' => 'checkout.session',
                    'metadata' => ['order_id' => (string) $order->id],
                ],
            ],
        ]);
        $this->postJsonRaw('/api/v1/payments/stripe/webhook', $lateFailPayload, $this->signStripePayload($lateFailPayload))
            ->assertOk()
            ->assertJsonPath('data.status', 'ignored');

        $this->assertSame('paid', $order->fresh()->payment_status);
        $this->assertSame('confirmed', $order->fresh()->status);
        $this->assertSame(8, $this->inventory->fresh()->quantity);
    }

    public function test_stripe_expiry_releases_reserved_inventory_and_coupon_usage(): void
    {
        $promo = Promotion::create([
            'name' => 'Promo Test',
            'type' => 'fixed',
            'value' => 100000,
            'is_active' => true,
            'usage_limit' => 5,
        ]);
        $coupon = Coupon::create(['promotion_id' => $promo->id, 'code' => 'PAY100', 'is_active' => true]);

        $order = $this->createOrder($this->customer->id, 'ORD-EXP-1', 'stripe', 2500000, 1, 100000);
        app(CouponCalculator::class)->reserveForOrder('PAY100', $order, 2500000, $this->customer->id);
        $this->assertSame(1, $coupon->fresh()->used_count);

        Sanctum::actingAs($this->customer);
        $this->postJson("/api/v1/payments/orders/{$order->id}/stripe-session")->assertCreated();
        $this->assertSame(1, $this->inventory->fresh()->reserved_quantity);

        $expiredPayload = json_encode([
            'id' => 'evt_expired_1',
            'type' => 'checkout.session.expired',
            'data' => [
                'object' => [
                    'id' => 'cs_test_session_1',
                    'object' => 'checkout.session',
                    'metadata' => ['order_id' => (string) $order->id],
                ],
            ],
        ]);

        $this->postJsonRaw('/api/v1/payments/stripe/webhook', $expiredPayload, $this->signStripePayload($expiredPayload))
            ->assertOk()
            ->assertJsonPath('data.status', 'processed');

        $this->assertSame('cancelled', $order->fresh()->status);
        $this->assertSame('failed', $order->fresh()->payment_status);
        $this->assertSame(0, $this->inventory->fresh()->reserved_quantity);
        $this->assertSame(10, $this->inventory->fresh()->quantity);
        $this->assertSame(0, $coupon->fresh()->used_count);
    }

    public function test_cod_collection_and_admin_stripe_refund_with_audit_trail(): void
    {
        $codOrder = $this->createOrder($this->customer->id, 'ORD-COD-1', 'cod', 2500000, 1);

        Sanctum::actingAs($this->employeeNoOrderPerm);
        $this->postJson("/api/v1/admin/payments/orders/{$codOrder->id}/cod-collect")->assertForbidden();

        Sanctum::actingAs($this->employee);
        $this->postJson("/api/v1/admin/payments/orders/{$codOrder->id}/cod-collect", ['note' => 'Shipper da nop tien'])
            ->assertOk()
            ->assertJsonPath('data.status', 'paid');

        $this->assertSame('paid', $codOrder->fresh()->payment_status);
        $this->postJson("/api/v1/admin/payments/orders/{$codOrder->id}/cod-collect")->assertStatus(422);

        $stripeOrder = $this->createOrder($this->customer->id, 'ORD-REF-1', 'stripe', 2500000, 2);
        Sanctum::actingAs($this->customer);
        $this->postJson("/api/v1/payments/orders/{$stripeOrder->id}/stripe-session")->assertCreated();

        $paidPayload = json_encode([
            'id' => 'evt_paid_for_refund',
            'type' => 'checkout.session.completed',
            'data' => [
                'object' => [
                    'id' => 'cs_test_session_1',
                    'object' => 'checkout.session',
                    'payment_intent' => 'pi_refund_target',
                    'currency' => 'vnd',
                    'amount_total' => 5000000,
                    'metadata' => ['order_id' => (string) $stripeOrder->id],
                ],
            ],
        ]);
        $this->postJsonRaw('/api/v1/payments/stripe/webhook', $paidPayload, $this->signStripePayload($paidPayload))->assertOk();
        $this->assertSame(8, $this->inventory->fresh()->quantity);

        Sanctum::actingAs($this->employee);
        $this->postJson("/api/v1/admin/payments/orders/{$stripeOrder->id}/refund", [
            'reason' => 'Khach yeu cau huy',
            'cancel_order' => true,
        ])->assertForbidden();

        Sanctum::actingAs($this->admin);
        $this->postJson("/api/v1/admin/payments/orders/{$stripeOrder->id}/refund", [
            'reason' => 'Khach huy don truoc khi giao',
            'cancel_order' => true,
        ])->assertOk()->assertJsonPath('data.status', 'refunded');

        $this->assertSame('refunded', $stripeOrder->fresh()->payment_status);
        $this->assertSame('cancelled', $stripeOrder->fresh()->status);
        $this->assertSame(10, $this->inventory->fresh()->quantity);
        $this->assertDatabaseHas('payment_events', [
            'order_id' => $stripeOrder->id,
            'event_type' => 'payment.refunded',
            'status' => 'processed',
        ]);
        $this->assertDatabaseHas('audit_logs', [
            'user_id' => $this->admin->id,
            'action' => 'payment.refunded',
        ]);

        $this->postJson("/api/v1/admin/payments/orders/{$stripeOrder->id}/refund", [
            'reason' => 'Hoan tien lan 2',
        ])->assertStatus(422);
    }

    private function bindFakeStripeGateway(): void
    {
        $real = new StripeGateway;
        $fake = new class($real) implements StripeGatewayInterface
        {
            public function __construct(private readonly StripeGateway $real) {}

            public function createCheckoutSession(array $params): array
            {
                return [
                    'id' => 'cs_test_session_1',
                    'url' => 'https://checkout.stripe.com/pay/cs_test_session_1',
                    'payment_intent' => null,
                    'expires_at' => now()->addMinutes(30)->timestamp,
                    'raw' => ['id' => 'cs_test_session_1', 'amount_total' => $params['line_items'][0]['price_data']['unit_amount']],
                ];
            }

            public function verifyWebhook(string $payload, string $signatureHeader, string $webhookSecret): array
            {
                return $this->real->verifyWebhook($payload, $signatureHeader, $webhookSecret);
            }

            public function refundPaymentIntent(string $paymentIntentId, int $amountMinorUnits, string $reason = 'requested_by_customer'): array
            {
                return [
                    'id' => 're_test_1',
                    'status' => 'succeeded',
                    'amount' => $amountMinorUnits,
                    'raw' => ['id' => 're_test_1', 'payment_intent' => $paymentIntentId, 'amount' => $amountMinorUnits],
                ];
            }
        };

        $this->app->instance(StripeGatewayInterface::class, $fake);
    }

    private function signStripePayload(string $payload): string
    {
        $timestamp = time();
        $signedPayload = $timestamp.'.'.$payload;
        $signature = hash_hmac('sha256', $signedPayload, $this->webhookSecret);

        return "t={$timestamp},v1={$signature}";
    }

    private function postJsonRaw(string $uri, string $rawBody, string $signature)
    {
        return $this->call('POST', $uri, [], [], [], [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_ACCEPT' => 'application/json',
            'HTTP_STRIPE_SIGNATURE' => $signature,
        ], $rawBody);
    }

    private function makeUserWithRole(string $roleName): User
    {
        $user = User::factory()->create(['status' => 'active']);
        $roleId = Role::where('name', $roleName)->value('id');
        $user->roles()->sync([$roleId]);

        return $user;
    }

    private function createOrder(
        int $userId,
        string $code,
        string $method,
        float $unitPrice,
        int $qty,
        float $discount = 0
    ): Order {
        $subtotal = $unitPrice * $qty;
        $total = max(0, $subtotal - $discount);

        $order = Order::create([
            'code' => $code,
            'user_id' => $userId,
            'customer_name' => 'Buyer',
            'customer_email' => 'buyer@example.com',
            'customer_phone' => '0900000000',
            'shipping_address' => ['line1' => '123 Test', 'city' => 'TP.HCM'],
            'status' => 'pending',
            'payment_status' => $method === 'stripe' ? 'pending' : 'unpaid',
            'payment_method' => $method,
            'subtotal' => $subtotal,
            'discount_amount' => $discount,
            'shipping_fee' => 0,
            'total' => $total,
            'source' => 'online',
            'placed_at' => now(),
        ]);

        OrderItem::create([
            'order_id' => $order->id,
            'product_id' => $this->variant->product_id,
            'variant_id' => $this->variant->id,
            'product_name' => 'Yonex Nanoflare Test',
            'variant_name' => $this->variant->name,
            'sku' => $this->variant->sku,
            'quantity' => $qty,
            'unit_price' => $unitPrice,
            'line_total' => $subtotal,
        ]);

        return $order;
    }
}
