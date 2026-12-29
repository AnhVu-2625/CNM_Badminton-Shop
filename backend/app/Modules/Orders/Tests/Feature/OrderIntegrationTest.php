<?php

namespace App\Modules\Orders\Tests\Feature;

use App\Modules\Authentication\Models\User;
use App\Modules\CartCheckout\Events\OrderPlaced;
use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Orders\Events\OrderStatusChanged;
use App\Modules\Orders\Models\Order;
use App\Modules\Promotions\Models\Coupon;
use App\Modules\UserManagement\Models\Permission;
use App\Modules\UserManagement\Models\Role;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Illuminate\Testing\TestResponse;
use PHPUnit\Framework\Attributes\DataProvider;
use RuntimeException;
use Tests\TestCase;

/**
 * M04 cart and checkout -> M06 orders -> M13 reports, through the public API only.
 * Case numbers (LK-01...) match docs/features/06-orders/docs/INTEGRATION-M04-M06-M13.md.
 */
class OrderIntegrationTest extends TestCase
{
    use RefreshDatabase;

    private ProductVariant $variant;

    private User $admin;

    private User $staff;

    private User $colleague;

    private User $customer;

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo('2026-12-21 05:00:00'); // noon in Vietnam
        $this->seed();
        Order::query()->forceDelete(); // start from a shop without sales
        config(['bank_transfer' => ['bank' => 'Test Bank', 'account_number' => '0123', 'account_name' => 'SHOP TEST']]);
        $this->variant = ProductVariant::where('sku', 'CAU-VC-MA-ong-12-qua')->firstOrFail(); // 560.000₫, 40 in stock
        $this->admin = User::where('username', 'admin')->firstOrFail();
        $this->staff = User::where('username', 'staff')->firstOrFail();
        $this->colleague = $this->user('EMPLOYEE');
        $this->customer = $this->user('CUSTOMER');
    }

    // ---- LK-01: the same money in every module ----

    public function test_the_checkout_total_is_the_order_total_and_later_the_revenue(): void
    {
        $this->addToCart(1);
        $quote = $this->as($this->customer)->getJson('/api/v1/checkout?coupon_code=BADMINTON10')->assertOk()
            ->assertJsonPath('data.coupon.valid', true)->json('data.cart.summary');
        $this->assertGreaterThan(0, $quote['discount']);
        $this->assertGreaterThan(0, $quote['shipping_fee']);
        $id = $this->checkout(['coupon_code' => 'BADMINTON10', 'expected_total' => $quote['total']]);

        $order = $this->mine($id)->json('data');
        foreach (['subtotal' => 'subtotal', 'discount_amount' => 'discount', 'shipping_fee' => 'shipping_fee', 'total' => 'total'] as $field => $quoted) {
            $this->assertSame($quote[$quoted], (int) $order[$field], $field);
        }
        $this->finish($id);
        $this->assertSame(
            ['total' => $quote['total'], 'orders' => 1, 'average' => $quote['total'], 'goods' => $quote['subtotal'], 'discount' => $quote['discount'], 'shipping' => $quote['shipping_fee']],
            $this->sales()->json('data.revenue'),
        );
        $this->dashboard($this->admin)->assertJsonPath('data.today', ['revenue' => $quote['total'], 'orders' => 1]);
    }

    /** LK-02: every way an order can stand, and what each module says about it. */
    #[DataProvider('stages')]
    public function test_each_stage_reads_the_same_in_every_module(string $payment, array $steps, string $status, bool $isRevenue, int $stock): void
    {
        $id = $this->order(2, $payment);
        foreach ($steps as $step) {
            $this->step($id, $step);
        }
        $this->mine($id)->assertJsonPath('data.status', $status);
        $this->as($this->admin)->getJson("/api/v1/admin/orders/$id")->assertJsonPath('data.status', $status);
        $report = $this->sales()->assertJsonPath('data.orders.total', 1)->assertJsonPath("data.orders.by_status.$status", 1);
        $total = $isRevenue ? (int) Order::find($id)->total : 0;
        $this->assertSame([$total, $isRevenue ? 1 : 0], [$report->json('data.revenue.total'), $report->json('data.revenue.orders')]);
        $this->assertCount($isRevenue ? 1 : 0, $report->json('data.top_products'));
        $this->assertSame($total, $report->json('data.series.29.revenue'));
        $this->assertSame($stock, $this->stock());
        $this->assertNumbersMatchTheirPages();
    }

    public static function stages(): array
    {
        $ship = ['confirmed', 'shipping'];

        return [
            'cash, just placed' => ['cod', [], 'pending', false, 38],
            'cash, confirmed' => ['cod', ['confirmed'], 'confirmed', false, 38],
            'cash, on its way' => ['cod', $ship, 'shipping', false, 38],
            'cash, delivered' => ['cod', [...$ship, 'completed'], 'completed', true, 38],
            'cash, customer cancels at once' => ['cod', ['cancel'], 'cancelled', false, 40],
            'cash, cancel request waiting' => ['cod', ['confirmed', 'cancel'], 'confirmed', false, 38],
            'cash, cancel request approved' => ['cod', ['confirmed', 'cancel', 'approve'], 'cancelled', false, 40],
            'cash, request refused then delivered' => ['cod', ['confirmed', 'cancel', 'reject', 'shipping', 'completed'], 'completed', true, 38],
            'cash, shop cancels' => ['cod', ['cancelled'], 'cancelled', false, 40],
            'cash, delivery failed' => ['cod', [...$ship, 'cancelled'], 'cancelled', false, 40],
            'transfer, waiting for money' => ['bank_transfer', [], 'pending', false, 38],
            'transfer, money received' => ['bank_transfer', ['received'], 'pending', false, 38],
            'transfer, delivered' => ['bank_transfer', ['received', ...$ship, 'completed'], 'completed', true, 38],
            'transfer, cancelled before paying' => ['bank_transfer', ['cancel'], 'cancelled', false, 40],
            'transfer, paid then cancelled' => ['bank_transfer', ['received', 'cancel', 'approve'], 'cancelled', false, 40],
            'transfer, cancelled and refunded' => ['bank_transfer', ['received', 'cancel', 'approve', 'refund'], 'cancelled', false, 40],
        ];
    }

    // ---- LK-03: overdue transfers ----

    /** The first page anyone opens after the deadline, whichever module it belongs to, already shows the order as cancelled. */
    #[DataProvider('pagesAfterTheDeadline')]
    public function test_any_page_opened_after_the_deadline_cancels_the_overdue_transfer(string $actor, string $path): void
    {
        $id = $this->order(2, 'bank_transfer');
        $this->travel(24)->hours();
        $this->travel(1)->minutes();
        $this->as($this->{$actor})->get('/api/v1/'.str_replace('{id}', (string) $id, $path))->assertOk();
        $this->assertSame(['cancelled', 40], [Order::find($id)->status, $this->stock()]);
        $this->assertSame(1, Order::find($id)->histories()->where('action', 'cancelled')->count());
    }

    public static function pagesAfterTheDeadline(): array
    {
        return [
            'M04 cart' => ['customer', 'cart'], 'M04 checkout' => ['customer', 'checkout'],
            'M06 my orders' => ['customer', 'my/orders'], 'M06 my order' => ['customer', 'my/orders/{id}'],
            'M06 staff list' => ['staff', 'admin/orders'], 'M06 staff order' => ['staff', 'admin/orders/{id}'],
            'M13 staff dashboard' => ['staff', 'admin/dashboard/stats'], 'M13 admin dashboard' => ['admin', 'admin/dashboard/stats'],
            'M13 sales' => ['admin', 'admin/reports/sales'], 'M13 stock' => ['admin', 'admin/reports/stock'], 'M13 export' => ['admin', 'admin/reports/export?type=orders'],
        ];
    }

    public function test_an_opened_order_is_current_even_when_the_shop_was_just_checked(): void
    {
        $id = $this->order(1, 'bank_transfer');
        $this->travel(24)->hours();
        $this->travel(-10)->seconds();
        $this->as(null)->getJson('/api/v1/cart')->assertOk(); // the once-a-minute check runs just too early
        $this->mine($id)->assertJsonPath('data.awaiting_payment', true)->assertJsonPath('data.bank_transfer.content', Order::find($id)->code);
        $this->travel(20)->seconds();
        $this->mine($id)->assertJsonPath('data.status', 'cancelled')->assertJsonPath('data.bank_transfer', null)->assertJsonPath('data.cancel', null);
        $this->assertSame(40, $this->stock());
    }

    public function test_an_expired_order_gives_the_last_item_and_the_coupon_back_to_checkout(): void
    {
        $this->variant->inventory()->update(['quantity' => 1]);
        $this->addToCart(1);
        $id = $this->checkout(['payment_method' => 'bank_transfer', 'coupon_code' => 'BADMINTON10']);
        $other = $this->user('CUSTOMER');
        $this->addToCart(1, $other)->assertStatus(422)->assertJsonPath('code', 'INSUFFICIENT_STOCK');

        $this->travel(25)->hours();
        $this->mine($id)->assertJsonPath('data.status', 'cancelled');
        $this->assertSame(0, Coupon::where('code', 'BADMINTON10')->value('used_count'));
        $this->addToCart(1)->assertCreated();
        $this->checkout(['coupon_code' => 'BADMINTON10']); // same customer, same code
        $this->sales()->assertJsonPath('data.orders.by_status.cancelled', 1)->assertJsonPath('data.orders.by_status.pending', 1);
    }

    // ---- LK-04: refunds ----

    public function test_a_late_transfer_is_owed_back_until_the_admin_records_the_refund(): void
    {
        $id = $this->order(1, 'bank_transfer');
        $total = (int) Order::find($id)->total;
        $this->refund($this->admin, $id)->assertStatus(409)->assertJsonPath('code', 'NO_REFUND_DUE'); // nothing was paid
        $this->travel(25)->hours();
        $this->mine($id)->assertJsonPath('data.status', 'cancelled');
        $this->step($id, 'received');

        $this->sales()->assertJsonPath('data.orders.excluded.needs_refund', ['orders' => 1, 'total' => $total]);
        $this->dashboard($this->admin)->assertJsonPath('data.orders.needs_refund', 1);
        $this->as($this->staff)->getJson("/api/v1/admin/orders/$id")->assertJsonPath('data.needs_refund', true)->assertJsonPath('data.can_refund', false);
        $this->refund(null, $id)->assertUnauthorized();
        $this->refund($this->customer, $id)->assertForbidden();
        $this->refund($this->staff, $id)->assertForbidden()->assertJsonPath('code', 'ADMIN_ONLY');

        $this->as($this->admin)->getJson("/api/v1/admin/orders/$id")->assertJsonPath('data.can_refund', true);
        $this->refund($this->admin, $id, 'FT2612')->assertOk()->assertJsonPath('data.payment_status', 'refunded')
            ->assertJsonPath('data.needs_refund', false)->assertJsonPath('data.can_refund', false);
        $this->refund($this->admin, $id)->assertStatus(409);
        $this->assertSame(['refunded'], Order::find($id)->payments()->pluck('status')->all());
        $this->sales()->assertJsonPath('data.orders.excluded.needs_refund.orders', 0)->assertJsonPath('data.orders.excluded.refunded', ['orders' => 1, 'total' => $total]);
        $this->dashboard($this->admin)->assertJsonPath('data.orders.needs_refund', 0);
        $mine = $this->mine($id)->assertJsonPath('data.payment_status', 'refunded');
        $this->assertStringNotContainsString('FT2612', $mine->content()); // internal note
        $this->assertSame(40, $this->stock());
    }

    public function test_only_cancelled_transfers_can_be_refunded_by_hand(): void
    {
        $delivered = $this->order(1, 'bank_transfer');
        $this->step($delivered, 'received');
        $this->refund($this->admin, $delivered)->assertStatus(409);
        $card = $this->order();
        Order::find($card)->update(['payment_method' => 'stripe', 'payment_status' => 'paid', 'status' => 'cancelled']);
        $this->refund($this->admin, $card)->assertStatus(409); // through Stripe, M05
        $this->refund($this->admin, 999999)->assertNotFound();
    }

    // ---- LK-05: dashboard numbers and the pages they open ----

    public function test_dashboard_numbers_match_the_order_lists_for_a_busy_shop(): void
    {
        $this->order();
        $this->order(1, 'bank_transfer');
        $this->step($this->order(1, 'bank_transfer'), 'received');
        $asked = $this->order();
        $this->step($asked, 'confirmed');
        $this->step($asked, 'cancel');
        $owed = $this->order(1, 'bank_transfer');
        foreach (['received', 'cancel', 'approve'] as $step) {
            $this->step($owed, $step);
        }
        $this->finish($this->order());
        $this->assign($this->order(), $this->colleague);

        $orders = $this->dashboard($this->admin)->json('data.orders');
        $this->assertSame([3, 1, 1, 1], [$orders['new'], $orders['awaiting_transfer'], $orders['cancel_requests'], $orders['needs_refund']]);
        $this->assertNumbersMatchTheirPages();
        // Report rows open the order list with the same dates.
        $day = '2026-12-21';
        foreach ($this->sales("from=$day&to=$day")->json('data.orders.by_status') as $status => $count) {
            $this->as($this->admin)->getJson("/api/v1/admin/orders?status=$status&from=$day&to=$day")->assertJsonPath('total', $count);
        }
    }

    // ---- LK-06: people leave ----

    #[DataProvider('waysToStopWorking')]
    public function test_orders_of_an_employee_who_can_no_longer_work_return_to_the_queue(string $how): void
    {
        $id = $this->order();
        $this->assign($id, $this->colleague);
        $this->dashboard($this->admin)->assertJsonPath('data.orders.unassigned', 0);
        match ($how) {
            'locked' => $this->colleague->update(['status' => 'locked']),
            'deleted' => $this->colleague->delete(),
            'moved' => $this->colleague->roles()->sync([Role::where('name', 'CUSTOMER')->value('id')]),
        };
        $this->dashboard($this->admin)->assertJsonPath('data.orders.unassigned', 1);
        $this->as($this->admin)->getJson('/api/v1/admin/orders?queue=unassigned')->assertJsonPath('total', 1)
            ->assertJsonPath('data.0.id', $id)->assertJsonPath('data.0.assignee.available', false);
        $this->as($this->staff)->getJson('/api/v1/admin/orders?queue=unassigned')->assertJsonPath('total', 0); // reassigning is the admin's call
        $this->assign($id, $this->staff);
        $this->as($this->admin)->getJson("/api/v1/admin/orders/$id")->assertJsonPath('data.assignee.available', true);
        $this->dashboard($this->admin)->assertJsonPath('data.orders.unassigned', 0);
        $this->finish($id);
    }

    public static function waysToStopWorking(): array
    {
        return [['locked'], ['deleted'], ['moved']];
    }

    public function test_losing_the_order_permission_closes_orders_and_the_dashboard_part_together(): void
    {
        $id = $this->order();
        $this->assign($id, $this->staff);
        Role::where('name', 'EMPLOYEE')->first()->permissions()->detach(Permission::where('name', 'manage_orders')->value('id'));
        $this->as($this->staff)->getJson("/api/v1/admin/orders/$id")->assertForbidden();
        $this->dashboard($this->staff)->assertOk()->assertJsonPath('data.orders', null);
        $this->dashboard($this->admin)->assertJsonPath('data.orders.unassigned', 1);
    }

    #[DataProvider('waysCustomersLeave')]
    public function test_the_shop_finishes_an_order_whose_customer_left(string $how): void
    {
        $id = $this->order();
        $how === 'locked' ? $this->customer->update(['status' => 'locked']) : $this->customer->delete();
        $this->finish($id);
        $this->sales()->assertJsonPath('data.revenue.orders', 1);
        $this->assertStringContainsString('Khách Test', $this->as($this->admin)->get('/api/v1/admin/reports/export')->assertOk()->streamedContent());
    }

    public static function waysCustomersLeave(): array
    {
        return [['locked'], ['deleted']];
    }

    // ---- LK-07: the catalog changes after the order ----

    public function test_an_order_keeps_its_name_and_price_when_the_product_changes(): void
    {
        $id = $this->order();
        $before = $this->mine($id)->json('data');
        $name = $before['items'][0]['product_name'];
        $this->variant->update(['price' => 999000]);
        Product::whereKey($this->variant->product_id)->update(['name' => 'Tên mới']);
        $after = $this->mine($id)->json('data');
        $this->assertSame([$before['total'], $name, $before['items'][0]['unit_price']], [$after['total'], $after['items'][0]['product_name'], $after['items'][0]['unit_price']]);
        $this->finish($id);
        $this->sales()->assertJsonPath('data.revenue.total', (int) $before['total'])->assertJsonPath('data.top_products.0.name', $name);
    }

    public function test_a_withdrawn_product_still_returns_stock_but_cannot_be_bought_again(): void
    {
        [$cancelled, $sold] = [$this->order(2), $this->order(1)];
        Product::find($this->variant->product_id)->delete();
        $this->variant->delete();
        $this->step($cancelled, 'cancel');
        $this->assertSame(39, $this->stock());
        $this->mine($cancelled)->assertJsonPath('data.items.0.variant_id', $this->variant->id);
        $this->addToCart(1)->assertStatus(422)->assertJsonPath('code', 'VARIANT_UNAVAILABLE'); // "Mua lại"
        $this->finish($sold);
        $this->sales()->assertJsonPath('data.top_products.0.quantity', 1);
    }

    public function test_buying_again_never_exceeds_the_stock_left_and_says_how_much_there_is(): void
    {
        $this->order(3);
        $this->variant->inventory()->update(['quantity' => 2]);
        $this->addToCart(3)->assertStatus(422)->assertJsonPath('code', 'INSUFFICIENT_STOCK')
            ->assertJsonPath('details.available', 2)->assertJsonPath('message', 'Chỉ còn 2 sản phẩm trong kho.');
    }

    // ---- LK-08: stock report ----

    public function test_stock_movements_follow_sales_and_cancellations(): void
    {
        $this->finish($this->order(2));
        $this->step($this->order(3), 'cancel');
        $row = collect($this->as($this->admin)->getJson('/api/v1/admin/reports/stock?per_page=50')->json('data'))->firstWhere('sku', $this->variant->sku);
        $this->assertSame([38, 3, 5], [$row['quantity'], $row['moved_in'], $row['moved_out']]);

        $this->variant->inventory()->update(['min_stock' => 36]);
        $before = $this->dashboard($this->staff)->json('data.low_stock.count');
        $last = $this->order(2); // 36 left: at the limit
        $this->dashboard($this->staff)->assertJsonPath('data.low_stock.count', $before + 1);
        $this->step($last, 'cancel');
        $this->dashboard($this->staff)->assertJsonPath('data.low_stock.count', $before);
    }

    // ---- LK-09: time ----

    public function test_an_order_placed_one_day_and_delivered_the_next_is_counted_on_the_right_days(): void
    {
        $this->travelTo('2026-12-21 16:30:00'); // 23:30 on the 21st in Vietnam
        $id = $this->order();
        $this->travelTo('2026-12-21 17:30:00'); // 00:30 on the 22nd
        $this->finish($id);
        $this->sales('from=2026-12-21&to=2026-12-21')->assertJsonPath('data.orders.total', 1)->assertJsonPath('data.revenue.orders', 0);
        $this->sales('from=2026-12-22&to=2026-12-22')->assertJsonPath('data.orders.total', 0)->assertJsonPath('data.revenue.orders', 1);
        $this->as($this->admin)->getJson('/api/v1/admin/orders?from=2026-12-21&to=2026-12-21')->assertJsonPath('total', 1);
    }

    // ---- LK-10: repeated requests and failing listeners ----

    public function test_repeating_checkout_and_completion_counts_everything_once(): void
    {
        $this->addToCart(2);
        $ids = [];
        foreach ([201, 200, 200] as $status) {
            $ids[] = $this->as($this->customer)->withHeader('Idempotency-Key', 'same-key-0001')
                ->postJson('/api/v1/checkout', $this->form())->assertStatus($status)->json('data.id');
        }
        $this->assertCount(1, array_unique($ids));
        $this->finish($ids[0]);
        $this->move($this->staff, $ids[0], 'completed')->assertStatus(409);
        $this->sales()->assertJsonPath('data.revenue.orders', 1)->assertJsonPath('data.top_products.0.quantity', 2);
        $this->assertSame(38, $this->stock());
    }

    public function test_a_failing_listener_never_loses_an_order_or_its_revenue(): void
    {
        Event::listen([OrderPlaced::class, OrderStatusChanged::class], fn () => throw new RuntimeException('mail server down'));
        $id = $this->order();
        $this->finish($id);
        $this->sales()->assertJsonPath('data.revenue.orders', 1);
    }

    // ---- Helpers ----

    /** Every number on both dashboards equals the total of the list it links to. */
    private function assertNumbersMatchTheirPages(): void
    {
        $links = [
            [$this->admin, ['new' => 'to_confirm', 'awaiting_transfer' => 'awaiting_transfer', 'cancel_requests' => 'cancel_requests', 'needs_refund' => 'needs_refund', 'unassigned' => 'unassigned', 'late' => 'late']],
            [$this->staff, ['new' => 'to_confirm', 'mine' => 'my_work', 'awaiting_transfer' => 'awaiting_transfer', 'cancel_requests' => 'cancel_requests', 'late' => 'late']],
        ];
        foreach ($links as [$actor, $queues]) {
            $orders = $this->dashboard($actor)->assertOk()->json('data.orders');
            foreach ($queues as $number => $queue) {
                $list = $this->as($actor)->getJson("/api/v1/admin/orders?queue=$queue")->assertOk();
                $this->assertSame([$orders[$number], $orders[$number]], [$list->json('total'), $list->json("counts.$queue")], "$actor->username: $number");
            }
        }
    }

    private function step(int $id, string $step): void
    {
        match ($step) {
            'cancel' => $this->as($this->customer)->postJson("/api/v1/my/orders/$id/cancel", ['reason' => 'Đổi ý'])->assertOk(),
            'approve', 'reject' => $this->as($this->staff)->postJson("/api/v1/admin/orders/$id/cancel-request", ['approve' => $step === 'approve', 'note' => 'Đã đóng gói'])->assertOk(),
            'received' => $this->as($this->staff)->postJson("/api/v1/admin/orders/$id/transfer")->assertOk(),
            'refund' => $this->refund($this->admin, $id)->assertOk(),
            'cancelled' => $this->move($this->admin, $id, $step, ['note' => 'Không giao được'])->assertOk(),
            default => $this->move($this->staff, $id, $step, ['carrier' => 'GHN'])->assertOk(),
        };
    }

    private function finish(int $id): void
    {
        foreach (['confirmed', 'shipping', 'completed'] as $step) {
            $this->step($id, $step);
        }
    }

    private function as(?User $user): static
    {
        $this->app['auth']->forgetGuards();
        $this->flushHeaders();

        return $user ? $this->withToken($user->createToken('test')->plainTextToken) : $this;
    }

    private function user(string $role): User
    {
        $user = User::factory()->create(['status' => 'active']);
        $user->roles()->attach(Role::where('name', $role)->value('id'));

        return $user;
    }

    private function addToCart(int $quantity, ?User $customer = null): TestResponse
    {
        return $this->as($customer ?? $this->customer)->postJson('/api/v1/cart/items', ['variant_id' => $this->variant->id, 'quantity' => $quantity]);
    }

    private function form(array $change = []): array
    {
        return [
            'customer_name' => 'Khách Test', 'customer_phone' => '0901234567', 'payment_method' => 'cod',
            'shipping_address' => ['line1' => '12 Lê Lợi', 'city' => 'Huế'], ...$change,
        ];
    }

    private function checkout(array $change = []): int
    {
        return $this->as($this->customer)->postJson('/api/v1/checkout', $this->form($change))->assertCreated()->json('data.id');
    }

    private function order(int $quantity = 1, string $payment = 'cod'): int
    {
        $this->addToCart($quantity)->assertCreated();

        return $this->checkout(['payment_method' => $payment]);
    }

    private function mine(int $id): TestResponse
    {
        return $this->as($this->customer)->getJson("/api/v1/my/orders/$id")->assertOk();
    }

    private function move(User $actor, int $id, string $status, array $data = []): TestResponse
    {
        return $this->as($actor)->patchJson("/api/v1/admin/orders/$id/status", ['status' => $status, ...$data]);
    }

    private function assign(int $id, User $to): void
    {
        $this->as($this->admin)->patchJson("/api/v1/admin/orders/$id/assignee", ['user_id' => $to->id])->assertOk();
    }

    private function refund(?User $actor, int $id, ?string $note = null): TestResponse
    {
        return $this->as($actor)->postJson("/api/v1/admin/orders/$id/refund", ['note' => $note]);
    }

    private function sales(string $query = ''): TestResponse
    {
        return $this->as($this->admin)->getJson("/api/v1/admin/reports/sales?$query")->assertOk();
    }

    private function dashboard(User $user): TestResponse
    {
        return $this->as($user)->getJson('/api/v1/admin/dashboard/stats');
    }

    private function stock(): int
    {
        return $this->variant->inventory()->value('quantity');
    }
}
