<?php

namespace Tests\Feature;

use App\Modules\Authentication\Models\User;
use App\Modules\BadmintonUtilities\Services\SendReminders;
use App\Modules\Catalog\Models\Category;
use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Email\Mail\OtpMail;
use App\Modules\Email\Models\EmailDelivery;
use App\Modules\Email\Services\EmailService;
use App\Modules\Orders\Models\Order;
use App\Modules\Payments\Models\Payment;
use App\Modules\Payments\Services\ExpirePendingPayments;
use App\Modules\Payments\Services\StripeGatewayInterface;
use App\Modules\UserManagement\Models\Role;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Testing\TestResponse;
use Tests\Support\CheckoutGateway;
use Tests\TestCase;

class CommerceFlowTest extends TestCase
{
    use RefreshDatabase;

    private CheckoutGateway $gateway;

    private array $tokens = [];

    private const SECRET = 'flow_test_webhook_secret';

    private const DELIVERY = ['customer_name' => 'Flow Customer', 'customer_phone' => '0912345678', 'shipping_address' => ['line1' => '12 Le Loi', 'city' => 'HCM']];

    protected function setUp(): void
    {
        parent::setUp();
        $this->freezeTime();
        $this->seed();
        Mail::fake();
        config(['services.stripe.secret' => 'configured-for-contract-tests', 'services.stripe.webhook_secret' => self::SECRET]);
        $this->gateway = new CheckoutGateway;
        $this->app->instance(StripeGatewayInterface::class, $this->gateway);
    }

    private function asToken(?string $token = null): static
    {
        Auth::forgetGuards();
        $this->flushHeaders();
        if ($token) {
            $this->withToken($token);
        }

        return $this;
    }

    private function asRole(string $username): static
    {
        if (! isset($this->tokens[$username])) {
            $this->asToken();
            $this->tokens[$username] = $this->postJson('/api/v1/auth/login', ['login' => $username, 'password' => 'Password@123'])->assertOk()->json('data.token');
        }

        return $this->asToken($this->tokens[$username]);
    }

    private function seedVariant(): ProductVariant
    {
        return ProductVariant::where('sku', 'VOT-YX-100ZZ-4u-g5')->first() ?? ProductVariant::whereHas('product', fn ($p) => $p->where('sku', 'VOT-YX-100ZZ'))->firstOrFail();
    }

    private function stripeOrder(): array
    {
        $variant = $this->seedVariant();
        $customer = User::factory()->create(['status' => 'active']);
        $customer->roles()->sync(Role::where('name', 'CUSTOMER')->pluck('id'));
        $this->tokens['customer'] = $customer->createToken('flow-check')->plainTextToken;
        $this->asRole('customer')->postJson('/api/v1/cart/items', ['variant_id' => $variant->id, 'quantity' => 2])->assertCreated();
        $order = $this->postJson('/api/v1/checkout', self::DELIVERY + ['payment_method' => 'stripe', 'coupon_code' => 'BADMINTON10'])->assertCreated()->json('data');

        return [Order::findOrFail($order['id']), $variant];
    }

    private function event(Payment $payment, string $id, string $type = 'checkout.session.completed'): TestResponse
    {
        $body = json_encode(['id' => $id, 'type' => $type, 'data' => ['object' => [
            'id' => $payment->provider_session_id, 'object' => 'checkout.session', 'payment_intent' => 'pi_flow_1',
            'amount_total' => (int) $payment->amount, 'currency' => 'vnd', 'payment_status' => 'paid',
            'metadata' => ['order_id' => (string) $payment->order_id],
        ]]]);
        $at = time();
        $signature = 't='.$at.',v1='.hash_hmac('sha256', $at.'.'.$body, self::SECRET);
        $this->asToken();

        return $this->call('POST', '/api/v1/payments/stripe/webhook', [], [], [], [
            'CONTENT_TYPE' => 'application/json', 'HTTP_ACCEPT' => 'application/json', 'HTTP_STRIPE_SIGNATURE' => $signature,
        ], $body);
    }

    public function test_four_actor_journey_from_approval_and_otp_to_cod_review_reminder_and_report(): void
    {
        $this->getJson('/api/v1/products')->assertOk();
        $this->postJson('/api/v1/checkout', self::DELIVERY + ['payment_method' => 'cod'])->assertUnauthorized();
        $day = now()->toDateString();
        $baseline = $this->asRole('admin')->getJson("/api/v1/admin/reports/sales?from=$day&to=$day")->assertOk()->json('data.revenue.total');
        $category = Category::where('slug', 'vot-cau-long')->firstOrFail();
        $requestId = $this->asRole('staff')->postJson('/api/v1/admin/products', [
            'name' => 'Vợt Flow', 'sku' => 'FLOW-RACKET', 'reason' => 'Đề xuất sản phẩm mới', 'brand_id' => $this->seedVariant()->product->brand_id, 'category_id' => $category->id, 'base_price' => 1000000,
            'variants' => [['sku' => 'FLOW-RACKET-4U', 'name' => '4U', 'price' => 1000000]],
            'thumbnail' => '/flow-racket.jpg',
        ])->assertStatus(202)->json('data.id');
        $this->postJson("/api/v1/admin/product-approvals/$requestId/approve")->assertForbidden();
        $this->asRole('admin')->postJson("/api/v1/admin/product-approvals/$requestId/approve")->assertOk();
        $product = Product::where('sku', 'FLOW-RACKET')->firstOrFail();
        $variant = $product->variants->first();
        $this->assertSame(0, $variant->inventory->quantity);
        $this->postJson('/api/v1/admin/utilities/specs', ['product_id' => $product->id, 'weight' => 83, 'balance' => 300, 'stiffness' => 4, 'max_kg' => 13])->assertOk();
        $this->asRole('staff')->postJson('/api/v1/admin/inventory/transactions', ['variant_id' => $variant->id, 'type' => 'import', 'quantity' => 10, 'note' => 'Nhập kho cho luồng nghiệm thu'])->assertSuccessful();
        $this->asToken()->getJson('/api/v1/products/'.$product->slug)->assertOk();
        $stringId = DB::table('string_options')->orderBy('id')->value('variant_id');
        $cart = $this->postJson('/api/v1/cart/items', ['variant_id' => $variant->id, 'quantity' => 2, 'stringing' => ['variant_id' => $stringId, 'kg' => 12]])->assertCreated()->json();
        $signup = $this->postJson('/api/v1/auth/register', ['name' => 'Flow Customer', 'email' => 'flow-customer@example.test', 'username' => 'flow_customer', 'password' => 'Password@123', 'password_confirmation' => 'Password@123'])->assertAccepted();
        $this->assertDatabaseMissing('users', ['email' => 'flow-customer@example.test']);
        $delivery = EmailDelivery::where('recipient', 'flow-customer@example.test')->where('kind', 'registration_otp')->firstOrFail();
        $otp = Mail::sent(OtpMail::class)->last()?->otp ?? $delivery->payload['otp'];
        app(EmailService::class)->deliver($delivery->id);
        Mail::assertSent(OtpMail::class);
        $verified = $this->postJson('/api/v1/auth/register/verify-otp', ['email' => 'flow-customer@example.test', 'challenge' => $signup->json('data.challenge'), 'otp' => $otp])->assertCreated();
        $customerToken = $verified->json('data.token');
        $this->asToken($customerToken)->withHeader('X-Cart-Token', $cart['cart_token'])->getJson('/api/v1/cart')->assertOk()->assertJsonCount(1, 'data.items');
        $preview = $this->getJson('/api/v1/checkout?coupon_code=BADMINTON10')->assertOk()->json('data');
        $orderData = self::DELIVERY + ['payment_method' => 'cod', 'coupon_code' => 'BADMINTON10', 'expected_total' => $preview['cart']['summary']['total']];
        $order = $this->withHeader('Idempotency-Key', 'full-flow-order-0001')->postJson('/api/v1/checkout', $orderData)->assertCreated()->json('data');
        $this->postJson('/api/v1/checkout', $orderData)->assertOk()->assertJsonPath('data.id', $order['id']);
        $this->assertDatabaseHas('inventories', ['variant_id' => $variant->id, 'quantity' => 8]);
        $review = ['order_item_id' => $order['items'][0]['id'], 'product_id' => $product->id, 'rating' => 5, 'content' => 'Sản phẩm tốt sau khi nhận hàng.'];
        $this->postJson('/api/v1/reviews', $review)->assertUnprocessable();
        $this->putJson('/api/v1/utilities/reminders/'.$order['id'], ['enabled' => true, 'sessions' => 3])->assertOk()->assertJsonPath('data.due_at', null);
        foreach (['confirmed', 'shipping', 'completed'] as $status) {
            $this->asRole('staff')->patchJson('/api/v1/admin/orders/'.$order['id'].'/status', ['status' => $status, 'carrier' => 'GHN', 'tracking_code' => 'FLOW-001'])->assertOk();
        }
        $saved = Order::findOrFail($order['id']);
        $this->assertSame('paid', $saved->payment_status);
        $this->assertSame(1, $saved->payments()->count());
        $this->assertNotNull($saved->stringReminder?->due_at);
        $reviewId = $this->asToken($customerToken)->postJson('/api/v1/reviews', $review)->assertCreated()->json('data.id');
        $this->postJson('/api/v1/reviews', $review)->assertUnprocessable();
        $this->getJson('/api/v1/products/'.$product->id.'/reviews')->assertJsonPath('summary.count', 1);
        $this->asRole('admin')->patchJson("/api/v1/admin/reviews/$reviewId/status", ['status' => 'hidden'])->assertOk();
        $this->asToken()->getJson('/api/v1/products/'.$product->id.'/reviews')->assertJsonPath('summary.count', 0);
        $this->asRole('admin')->patchJson("/api/v1/admin/reviews/$reviewId/status", ['status' => 'approved'])->assertOk();
        $this->asToken()->getJson('/api/v1/products/'.$product->id.'/reviews')->assertJsonPath('summary.count', 1)->assertJsonPath('summary.average', 5);
        $this->asRole('admin')->getJson("/api/v1/admin/reports/sales?from=$day&to=$day")->assertOk()->assertJsonPath('data.revenue.total', $baseline + (int) $saved->total);
        $this->getJson("/api/v1/admin/reports/export?from=$day&to=$day&type=orders")->assertOk();
        $this->asToken($customerToken)->postJson('/api/v1/chatbot/message', ['message' => 'Tra cứu đơn '.$saved->code])->assertOk()->assertSee($saved->code);
        $this->asToken()->postJson('/api/v1/chatbot/message', ['message' => 'Tra cứu đơn '.$saved->code])->assertOk()->assertDontSee($saved->code);
        $this->travel(32)->days();
        (new SendReminders)();
        (new SendReminders)();
        $this->assertSame(1, EmailDelivery::where('kind', 'reminder')->where('recipient', 'flow-customer@example.test')->count());
        foreach (EmailDelivery::where('status', 'pending')->pluck('id') as $id) {
            app(EmailService::class)->deliver($id);
        }
        $this->assertDatabaseMissing('email_deliveries', ['status' => 'failed']);
        foreach (['welcome', 'order', 'payment', 'order_status', 'reminder'] as $kind) {
            $this->assertDatabaseHas('email_deliveries', ['kind' => $kind, 'status' => 'sent', 'recipient' => 'flow-customer@example.test']);
        }
    }

    public function test_stripe_session_reuse_signed_success_refund_and_stock_are_consistent(): void
    {
        [$order, $variant] = $this->stripeOrder();
        $stock = $variant->inventory->fresh()->quantity;
        $first = $this->postJson("/api/v1/payments/orders/$order->id/stripe-session")->assertCreated()->json('data');
        $this->postJson("/api/v1/payments/orders/$order->id/stripe-session")->assertCreated()->assertJsonPath('data.session_id', $first['session_id']);
        $this->assertSame(1, $this->gateway->sessions);
        $payment = Payment::findOrFail($first['payment_id']);
        $this->event($payment, 'evt_flow_paid')->assertOk();
        $this->event($payment, 'evt_flow_paid')->assertOk()->assertJsonPath('data.duplicate', true);
        $this->event($payment, 'evt_flow_expiry', 'checkout.session.expired')->assertOk();
        $this->assertDatabaseHas('inventories', ['variant_id' => $variant->id, 'quantity' => $stock - 2, 'reserved_quantity' => 0]);
        $this->assertSame('paid', $order->fresh()->payment_status);
        $this->asRole('admin')->postJson("/api/v1/admin/payments/orders/$order->id/refund", ['reason' => 'Khách yêu cầu hủy trước giao', 'cancel_order' => true])->assertOk();
        $this->postJson("/api/v1/admin/payments/orders/$order->id/refund", ['reason' => 'Lặp lại'])->assertUnprocessable();
        $this->assertSame(1, $this->gateway->refunds);
        $this->assertDatabaseHas('inventories', ['variant_id' => $variant->id, 'quantity' => $stock, 'reserved_quantity' => 0]);
    }

    public function test_abandoned_stripe_order_without_a_session_expires_once_and_releases_coupon(): void
    {
        [$order, $variant] = $this->stripeOrder();
        $stock = $variant->inventory->fresh()->quantity;
        $this->assertDatabaseHas('inventories', ['variant_id' => $variant->id, 'reserved_quantity' => 2]);
        $this->travel(31)->minutes();
        $this->artisan('payments:expire-pending')->assertSuccessful();
        $this->artisan('payments:expire-pending')->assertSuccessful();
        $this->assertSame('cancelled', $order->fresh()->status);
        $this->assertDatabaseHas('inventories', ['variant_id' => $variant->id, 'quantity' => $stock, 'reserved_quantity' => 0]);
        $this->assertDatabaseHas('coupon_usages', ['order_id' => $order->id, 'status' => 'released']);
        $this->assertDatabaseCount('payments', 0);
    }

    public function test_late_payment_after_expiry_requires_refund_without_taking_stock_again(): void
    {
        [$order, $variant] = $this->stripeOrder();
        $stock = $variant->inventory->fresh()->quantity;
        $id = $this->postJson("/api/v1/payments/orders/$order->id/stripe-session")->assertCreated()->json('data.payment_id');
        $this->travel(31)->minutes();
        $this->assertTrue(app(ExpirePendingPayments::class)->expire($order->id));
        $this->assertFalse(app(ExpirePendingPayments::class)->expire($order->id));
        $this->event(Payment::findOrFail($id), 'evt_late_paid')->assertOk();
        $this->assertSame('cancelled', $order->fresh()->status);
        $this->assertSame('paid', $order->fresh()->payment_status);
        $this->assertDatabaseHas('inventories', ['variant_id' => $variant->id, 'quantity' => $stock, 'reserved_quantity' => 0]);
        $this->asRole('admin')->postJson("/api/v1/admin/payments/orders/$order->id/refund", ['reason' => 'Thanh toán đến sau hủy'])->assertOk();
        $this->assertDatabaseHas('inventories', ['variant_id' => $variant->id, 'quantity' => $stock, 'reserved_quantity' => 0]);
    }
}
