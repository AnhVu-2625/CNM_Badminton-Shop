<?php

namespace App\Modules\Orders\Tests\Feature;

use App\Modules\Authentication\Models\User;
use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Orders\Events\OrderStatusChanged;
use App\Modules\Orders\Exceptions\OrderException;
use App\Modules\Orders\Models\Order;
use App\Modules\Promotions\Models\Coupon;
use App\Modules\UserManagement\Models\Permission;
use App\Modules\UserManagement\Models\Role;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Event;
use Illuminate\Testing\TestResponse;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class OrderWorkflowTest extends TestCase
{
    use RefreshDatabase;

    private ProductVariant $variant;

    private User $admin;

    private User $staff;

    private User $otherStaff;

    private User $customer;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
        $this->variant = ProductVariant::where('sku', 'CAU-VC-MA-ong-12-qua')->firstOrFail(); // 560.000₫, 40 in stock
        $this->admin = User::where('username', 'admin')->firstOrFail();
        $this->staff = User::where('username', 'staff')->firstOrFail();
        $this->otherStaff = $this->user('EMPLOYEE');
        $this->customer = $this->user('CUSTOMER');
    }

    // ---- Whole journey ----

    public function test_order_goes_from_placed_to_completed_and_every_actor_sees_the_right_thing(): void
    {
        Event::fake([OrderStatusChanged::class]);
        $id = $this->order(2);

        $this->as($this->staff)->getJson("/api/v1/admin/orders/$id")->assertOk()
            ->assertJsonPath('data.next', ['confirmed', 'cancelled'])->assertJsonPath('data.can_claim', true);
        $this->move($this->staff, $id, 'confirmed')->assertOk()->assertJsonPath('data.assignee.id', $this->staff->id);
        $this->move($this->staff, $id, 'shipping')->assertStatus(422)->assertJsonValidationErrors('carrier');
        $this->move($this->staff, $id, 'shipping', ['carrier' => 'GHN', 'tracking_code' => 'GHN123', 'note' => 'Gọi trước khi giao'])
            ->assertOk()->assertJsonPath('data.shipment.tracking_code', 'GHN123');
        $this->move($this->staff, $id, 'completed')->assertOk()->assertJsonPath('data.payment_status', 'paid')->assertJsonPath('data.next', []);

        $mine = $this->as($this->customer)->getJson("/api/v1/my/orders/$id")->assertOk()
            ->assertJsonPath('data.status', 'completed')->assertJsonPath('data.shipment.carrier', 'GHN')->assertJsonPath('data.cancel', null);
        $this->assertSame(['placed', 'confirmed', 'shipping', 'completed'], $mine->json('data.timeline.*.action'));
        // Staff names and internal notes stay inside the shop.
        $this->assertStringNotContainsString($this->staff->name, $mine->content());
        $this->assertStringNotContainsString('Gọi trước', $mine->content());
        $this->assertArrayNotHasKey('assignee', $mine->json('data'));

        $this->as($this->admin)->getJson("/api/v1/admin/orders/$id")->assertOk()
            ->assertJsonPath('data.timeline.2.actor', $this->staff->name)->assertJsonPath('data.timeline.2.note', 'Gọi trước khi giao');
        $this->assertSame(38, $this->stock()); // taken once at checkout, never again
        $this->assertNotNull(Order::find($id)->completed_at);
        Event::assertDispatchedTimes(OrderStatusChanged::class, 3);
    }

    // ---- Transitions ----

    #[DataProvider('forbiddenMoves')]
    public function test_statuses_cannot_be_skipped_repeated_or_reversed(string $from, string $to): void
    {
        $id = $this->order();
        Order::find($id)->update(['status' => $from]);
        foreach ([$this->staff, $this->admin] as $actor) {
            $this->move($actor, $id, $to, ['carrier' => 'GHN', 'note' => 'x'])->assertStatus(409)->assertJsonPath('code', 'INVALID_TRANSITION');
        }
        $this->assertSame($from, Order::find($id)->status);
        $this->assertSame(39, $this->stock());
    }

    public static function forbiddenMoves(): array
    {
        return [
            ['pending', 'shipping'], ['pending', 'completed'], ['confirmed', 'confirmed'], ['confirmed', 'completed'],
            ['shipping', 'confirmed'], ['completed', 'shipping'], ['completed', 'cancelled'], ['cancelled', 'confirmed'], ['cancelled', 'cancelled'],
        ];
    }

    public function test_unknown_or_retired_statuses_are_rejected(): void
    {
        $id = $this->order();
        foreach (['pending', 'processing', 'returned', 'paid', ''] as $status) {
            $this->move($this->admin, $id, $status)->assertStatus(422);
        }
    }

    public function test_stripe_order_waits_for_payment_and_paid_orders_need_a_refund_when_cancelled(): void
    {
        $id = $this->order();
        Order::find($id)->update(['payment_method' => 'stripe', 'payment_status' => 'pending']);
        $this->as($this->customer)->getJson("/api/v1/my/orders/$id")->assertJsonPath('data.awaiting_payment', true);
        $this->move($this->staff, $id, 'confirmed')->assertStatus(409);

        Order::find($id)->update(['payment_status' => 'paid']);
        // Paid: the customer asks, because someone has to send the money back.
        $this->cancel($this->customer, $id, 'Đổi ý')->assertOk()->assertJsonPath('data.status', 'pending')->assertJsonPath('data.cancel', 'requested');
        $this->answer($this->staff, $id, true)->assertOk()
            ->assertJsonPath('data.status', 'cancelled')->assertJsonPath('data.needs_refund', true)->assertJsonPath('data.payment_status', 'paid');
    }

    public function test_bank_transfer_waits_until_staff_confirm_the_money(): void
    {
        $id = $this->transferOrder();
        $this->as($this->customer)->getJson("/api/v1/my/orders/$id")->assertJsonPath('data.awaiting_payment', true)
            ->assertJsonPath('data.bank_transfer.account_number', '0123');
        $this->move($this->staff, $id, 'confirmed')->assertStatus(409);
        $this->received(null, $id)->assertUnauthorized();
        $this->received($this->customer, $id)->assertForbidden();
        $this->assign($this->admin, $id, $this->staff->id)->assertOk();
        $this->received($this->otherStaff, $id)->assertForbidden()->assertJsonPath('code', 'NOT_ASSIGNED');

        $this->received($this->staff, $id)->assertOk()->assertJsonPath('data.payment_status', 'paid')
            ->assertJsonPath('data.awaits_transfer', false)->assertJsonPath('data.next', ['confirmed', 'cancelled']);
        $this->received($this->admin, $id)->assertStatus(409)->assertJsonPath('code', 'NO_TRANSFER_DUE');
        $this->assertSame(1, Order::find($id)->payments()->where('provider', 'bank_transfer')->where('status', 'paid')->count());
        $this->as($this->customer)->getJson("/api/v1/my/orders/$id")->assertJsonPath('data.bank_transfer', null)->assertJsonPath('data.cancel', 'request');
        $this->move($this->staff, $id, 'confirmed')->assertOk();
        $this->received($this->admin, $this->order())->assertStatus(409); // cash on delivery
    }

    public function test_unpaid_transfer_expires_after_24_hours_and_returns_stock_once(): void
    {
        [$unpaid, $paid, $cash] = [$this->transferOrder(2), $this->transferOrder(), $this->order()];
        $this->received($this->staff, $paid)->assertOk();
        $this->travel(23)->hours();
        $this->as($this->admin)->getJson('/api/v1/admin/orders')->assertOk();
        $this->assertSame('pending', Order::find($unpaid)->status);
        $this->assertSame(36, $this->stock());

        $this->travel(61)->minutes();
        $this->as(null)->getJson('/api/v1/cart')->assertOk(); // any shopper's page frees the stock
        $this->travel(2)->minutes();
        $this->as(null)->getJson('/api/v1/cart')->assertOk();
        $this->assertSame(['cancelled', 'pending', 'pending'], [Order::find($unpaid)->status, Order::find($paid)->status, Order::find($cash)->status]);
        $this->assertSame(38, $this->stock());
        $this->as($this->customer)->getJson("/api/v1/my/orders/$unpaid")->assertJsonPath('data.cancel_reason', 'Quá hạn thanh toán chuyển khoản.');

        // Money that arrives late is recorded, and the shop is told to give it back.
        $this->received($this->admin, $unpaid)->assertOk()->assertJsonPath('data.status', 'cancelled')->assertJsonPath('data.needs_refund', true);
        $this->assertSame(38, $this->stock());
    }

    public function test_amounts_are_locked_after_payment(): void
    {
        $order = Order::find($this->order());
        $order->update(['shipping_fee' => 0]);
        $order->update(['payment_status' => 'paid']);
        $this->expectException(OrderException::class);
        $order->update(['total' => 1]);
    }

    // ---- Customer cancelling ----

    public function test_customer_cancels_a_pending_order_at_once_and_stock_returns_once(): void
    {
        $id = $this->order(3, 'BADMINTON10');
        $this->assertSame([37, 1], [$this->stock(), Coupon::where('code', 'BADMINTON10')->firstOrFail()->used_count]);
        $this->cancel($this->customer, $id)->assertOk()->assertJsonPath('data.status', 'cancelled')->assertJsonPath('message', 'Đã hủy đơn hàng.');
        $this->cancel($this->customer, $id)->assertStatus(422);
        $this->move($this->admin, $id, 'cancelled', ['note' => 'x'])->assertStatus(409);
        $this->assertSame([40, 0], [$this->stock(), Coupon::where('code', 'BADMINTON10')->firstOrFail()->used_count]);
    }

    public function test_confirmed_order_needs_a_request_that_staff_can_approve(): void
    {
        $id = $this->order(2);
        $this->move($this->staff, $id, 'confirmed');
        $this->cancel($this->customer, $id)->assertStatus(422)->assertJsonPath('code', 'REASON_REQUIRED');
        $this->cancel($this->customer, $id, 'Đặt nhầm mẫu')->assertOk()->assertJsonPath('data.status', 'confirmed');
        $this->cancel($this->customer, $id, 'Đặt nhầm mẫu')->assertStatus(409)->assertJsonPath('code', 'ALREADY_REQUESTED');
        $this->assertSame(38, $this->stock());

        $this->as($this->staff)->getJson('/api/v1/admin/orders?queue=cancel_requests')->assertJsonPath('total', 1)->assertJsonPath('data.0.cancel_reason', 'Đặt nhầm mẫu');
        $this->move($this->staff, $id, 'shipping', ['carrier' => 'GHN'])->assertStatus(409); // must answer first
        $this->answer($this->staff, $id, true)->assertOk()->assertJsonPath('data.status', 'cancelled');
        $this->answer($this->staff, $id, true)->assertStatus(409)->assertJsonPath('code', 'NO_REQUEST');
        $this->assertSame(40, $this->stock());
    }

    public function test_rejected_request_keeps_the_order_and_tells_the_customer_why(): void
    {
        $id = $this->order();
        $this->move($this->staff, $id, 'confirmed');
        $this->cancel($this->customer, $id, 'Đổi ý');
        $this->answer($this->staff, $id, false)->assertStatus(422)->assertJsonValidationErrors('note');
        $this->answer($this->staff, $id, false, 'Hàng đã đóng gói')->assertOk()->assertJsonPath('data.next', ['shipping', 'cancelled']);
        $this->as($this->customer)->getJson("/api/v1/my/orders/$id")->assertJsonPath('data.cancel', 'request')
            ->assertJsonPath('data.timeline.3.action', 'cancel_rejected')->assertJsonPath('data.timeline.3.note', 'Hàng đã đóng gói');
        $this->assertSame(39, $this->stock());
    }

    public function test_after_shipping_only_the_admin_can_cancel_and_stock_returns(): void
    {
        $id = $this->order();
        $this->move($this->staff, $id, 'confirmed');
        $this->move($this->staff, $id, 'shipping', ['carrier' => 'GHN']);
        $this->cancel($this->customer, $id, 'Đổi ý')->assertStatus(422)->assertJsonPath('code', 'CANNOT_CANCEL');
        $this->move($this->staff, $id, 'cancelled', ['note' => 'x'])->assertStatus(409);
        $this->move($this->admin, $id, 'cancelled')->assertStatus(422)->assertJsonValidationErrors('note');
        $this->move($this->admin, $id, 'cancelled', ['note' => 'Khách không nhận hàng'])->assertOk();
        $this->assertSame(40, $this->stock());
        $this->as($this->customer)->getJson("/api/v1/my/orders/$id")->assertJsonPath('data.cancel_reason', 'Khách không nhận hàng');
    }

    // ---- Permissions ----

    public function test_customers_and_guests_cannot_reach_other_orders_or_staff_tools(): void
    {
        $id = $this->order();
        $stranger = $this->user('CUSTOMER');
        $this->as($stranger)->getJson('/api/v1/my/orders')->assertOk()->assertJsonPath('total', 0);
        $this->as($stranger)->getJson("/api/v1/my/orders/$id")->assertNotFound();
        $this->cancel($stranger, $id, 'x')->assertNotFound();
        foreach ([$this->customer, null] as $actor) {
            $expected = $actor ? 403 : 401;
            $this->as($actor)->getJson('/api/v1/admin/orders')->assertStatus($expected);
            $this->as($actor)->getJson('/api/v1/admin/orders/staff')->assertStatus($expected);
            $this->move($actor, $id, 'confirmed')->assertStatus($expected);
            $this->answer($actor, $id, true)->assertStatus($expected);
            $this->assign($actor, $id, $this->staff->id)->assertStatus($expected);
        }
        $this->as(null)->getJson("/api/v1/my/orders/$id")->assertUnauthorized();
        $this->cancel(null, $id)->assertUnauthorized();
        $this->assertSame('pending', Order::find($id)->status);
    }

    public function test_employee_cannot_see_or_change_an_order_assigned_to_someone_else(): void
    {
        $id = $this->order();
        $free = $this->order();
        $this->assign($this->admin, $id, $this->staff->id)->assertOk();

        $this->as($this->otherStaff)->getJson("/api/v1/admin/orders/$id")->assertForbidden()->assertJsonPath('code', 'NOT_ASSIGNED');
        $this->move($this->otherStaff, $id, 'confirmed')->assertForbidden();
        $this->assign($this->otherStaff, $id, $this->otherStaff->id)->assertForbidden();
        $this->answer($this->otherStaff, $id, true)->assertForbidden();
        $list = $this->as($this->otherStaff)->getJson('/api/v1/admin/orders')->assertOk();
        $this->assertContains($free, $list->json('data.*.id'));
        $this->assertNotContains($id, $list->json('data.*.id'));
        $this->move($this->staff, $id, 'confirmed')->assertOk();
    }

    public function test_employee_claims_free_orders_and_only_admin_reassigns(): void
    {
        $id = $this->order();
        $this->assign($this->staff, $id, $this->otherStaff->id)->assertForbidden();
        $this->assign($this->staff, $id, $this->staff->id)->assertOk()->assertJsonPath('data.assignee.id', $this->staff->id);
        $this->assign($this->staff, $id, null)->assertForbidden();
        $this->as($this->staff)->getJson('/api/v1/admin/orders/staff')->assertForbidden();

        $this->as($this->admin)->getJson('/api/v1/admin/orders/staff')->assertOk()->assertJsonCount(2, 'data');
        $this->assign($this->admin, $id, $this->customer->id)->assertStatus(422)->assertJsonPath('code', 'NOT_ELIGIBLE');
        $this->assign($this->admin, $id, $this->otherStaff->id)->assertOk();
        $this->as($this->staff)->getJson("/api/v1/admin/orders/$id")->assertForbidden();
        $this->assign($this->admin, $id, null)->assertOk()->assertJsonPath('data.assignee', null);
        $this->move($this->admin, $id, 'cancelled', ['note' => 'x']);
        $this->assign($this->admin, $id, $this->staff->id)->assertStatus(409);
    }

    public function test_employee_without_the_order_permission_and_locked_accounts_are_refused(): void
    {
        $id = $this->order();
        Role::where('name', 'EMPLOYEE')->first()->permissions()->detach(Permission::where('name', 'manage_orders')->value('id'));
        $this->as($this->staff)->getJson('/api/v1/admin/orders')->assertForbidden()->assertJsonPath('code', 'PERMISSION_DENIED');
        $this->move($this->staff, $id, 'confirmed')->assertForbidden();
        $this->move($this->admin, $id, 'confirmed')->assertOk(); // admins do not depend on it

        $this->admin->update(['status' => 'locked']);
        $this->as($this->admin)->getJson('/api/v1/admin/orders')->assertForbidden();
        $this->customer->update(['status' => 'locked']);
        $this->as($this->customer)->getJson("/api/v1/my/orders/$id")->assertForbidden()->assertJsonPath('code', 'ACCOUNT_LOCKED');
    }

    // ---- Lists ----

    public function test_a_customer_finds_an_old_order_by_code_or_product_on_any_page(): void
    {
        $ids = [$this->order(), $this->order(), $this->order()];
        $this->move($this->staff, $ids[1], 'confirmed');
        Order::find($ids[0])->items()->update(['product_name' => 'Vợt Đỏ Thử Nghiệm']);
        $code = Order::find($ids[0])->code;
        foreach ([$code, strtolower(substr($code, -6)), 'vot do', 'THỬ NGHIỆM'] as $text) {
            $this->as($this->customer)->getJson('/api/v1/my/orders?per_page=1&q='.urlencode($text))->assertOk()
                ->assertJsonPath('total', 1)->assertJsonPath('data.0.id', $ids[0])->assertJsonPath('counts', ['pending' => 1]);
        }
        $this->as($this->customer)->getJson('/api/v1/my/orders?status=confirmed')
            ->assertJsonPath('total', 1)->assertJsonPath('counts.pending', 2)->assertJsonPath('counts.confirmed', 1);
        $this->as($this->customer)->getJson('/api/v1/my/orders?q=%25')->assertJsonPath('total', 0);
        $this->as($this->user('CUSTOMER'))->getJson('/api/v1/my/orders?q='.$code)->assertJsonPath('total', 0);
    }

    public function test_list_filters_search_counts_and_paginates(): void
    {
        $ids = [$this->order(), $this->order(), $this->order()];
        $this->move($this->staff, $ids[0], 'confirmed');
        $code = Order::find($ids[1])->code;

        $list = $this->as($this->staff)->getJson('/api/v1/admin/orders?per_page=2')->assertOk()->assertJsonPath('total', 4)->assertJsonCount(2, 'data');
        $this->assertSame([2, 1, 1], [$list->json('counts.pending'), $list->json('counts.confirmed'), $list->json('counts.completed')]);
        $this->assertSame([0, 2, 1], [$list->json('counts.cancel_requests'), $list->json('counts.unassigned'), $list->json('counts.mine')]);
        $this->as($this->staff)->getJson('/api/v1/admin/orders?status=confirmed')->assertJsonPath('total', 1)->assertJsonPath('data.0.id', $ids[0]);
        $this->as($this->staff)->getJson('/api/v1/admin/orders?queue=mine')->assertJsonPath('total', 1);
        $this->as($this->staff)->getJson('/api/v1/admin/orders?q='.strtolower($code))->assertJsonPath('total', 1)->assertJsonPath('data.0.id', $ids[1]);
        $this->as($this->staff)->getJson('/api/v1/admin/orders?q=%25')->assertJsonPath('total', 0); // "%" is text, not a wildcard
        foreach (['status=nope', 'per_page=500', 'from=2026-13-01', 'from=2026-12-21&to=2026-12-20'] as $bad) {
            $this->as($this->staff)->getJson("/api/v1/admin/orders?$bad")->assertStatus(422);
        }
        $this->as($this->customer)->getJson('/api/v1/my/orders?status=confirmed')->assertJsonPath('total', 1)->assertJsonPath('data.0.id', $ids[0]);
    }

    public function test_date_filter_uses_the_vietnamese_day(): void
    {
        $id = $this->order();
        Order::whereKey($id)->update(['created_at' => '2026-12-20 18:30:00']); // 01:30 on the 21st in Vietnam
        $this->as($this->admin)->getJson('/api/v1/admin/orders?from=2026-12-21&to=2026-12-21&status=pending')->assertJsonPath('total', 1);
        $this->as($this->admin)->getJson('/api/v1/admin/orders?from=2026-12-20&to=2026-12-20&status=pending')->assertJsonPath('total', 0);
    }

    // ---- Late orders and failed deliveries ----

    public function test_orders_standing_still_are_listed_as_late_until_someone_acts(): void
    {
        Order::query()->update(['created_at' => now()->subDays(9)]); // The seeded, completed order never counts.
        $id = $this->order();
        $unpaid = $this->transferOrder();
        $this->assertLate($id, null);

        $this->travel(23)->hours();
        $this->assertLate($id, null);
        $this->travel(1)->hours();
        $this->assertLate($id, 'Chờ duyệt quá 24 giờ');
        $this->move($this->staff, $id, 'confirmed')->assertOk()->assertJsonPath('data.late', null);
        $this->travel(24)->hours();
        $this->assertLate($id, 'Chưa gửi hàng quá 24 giờ');
        $this->move($this->staff, $id, 'shipping', ['carrier' => 'GHN'])->assertOk()->assertJsonPath('data.late', null);
        $this->travel(5)->days();
        $this->assertLate($id, 'Đang giao quá 5 ngày');
        $this->move($this->staff, $id, 'completed')->assertOk()->assertJsonPath('data.late', null);
        $this->assertLate($id, null);
        $this->assertNotSame('pending', Order::find($unpaid)->status); // An unpaid transfer expires, it is never the shop's delay.
    }

    public function test_failed_deliveries_are_counted_shown_to_the_customer_and_limited(): void
    {
        $id = $this->order();
        $fail = fn (User $actor, ?string $note = 'Khách không nghe máy') => $this->as($actor)->postJson("/api/v1/admin/orders/$id/failed-delivery", ['note' => $note]);
        $fail($this->staff)->assertStatus(409)->assertJsonPath('code', 'NOT_SHIPPING');
        $this->move($this->staff, $id, 'confirmed')->assertOk();
        $this->move($this->staff, $id, 'shipping', ['carrier' => 'GHN'])->assertOk()->assertJsonPath('data.can_report_failure', true);

        $fail($this->staff, '')->assertStatus(422)->assertJsonValidationErrors('note');
        $fail($this->otherStaff)->assertStatus(403);
        $this->as($this->staff)->postJson("/api/v1/admin/orders/$id/failed-delivery", ['note' => 'Gửi lại', 'seen_failures' => 1])
            ->assertStatus(409)->assertJsonPath('code', 'ALREADY_REPORTED');
        $fail($this->customer)->assertStatus(403);
        foreach ([1, 2, 3] as $count) {
            $fail($this->staff)->assertOk()->assertJsonPath('data.failed_deliveries', $count)->assertJsonPath('data.status', 'shipping');
        }
        $this->assertLate($id, 'Giao 3 lần không thành công');
        $fail($this->staff)->assertStatus(409)->assertJsonPath('code', 'DELIVERY_LIMIT');

        $mine = $this->as($this->customer)->getJson("/api/v1/my/orders/$id")->assertOk();
        $this->assertSame('delivery_failed', $mine->json('data.timeline.3.action'));
        $this->assertSame('Khách không nghe máy', $mine->json('data.timeline.3.note'));
        $this->assertSame(39, $this->stock()); // The goods are still out.
        $this->move($this->admin, $id, 'cancelled', ['note' => 'Không giao được'])->assertOk();
        $this->assertSame(40, $this->stock());
        $this->assertLate($id, null);
    }

    /** The list, its badge and the order itself must agree. */
    private function assertLate(int $id, ?string $reason): void
    {
        $list = $this->as($this->admin)->getJson('/api/v1/admin/orders?queue=late')->assertOk();
        $this->assertSame($reason ? [$id] : [], $list->json('data.*.id'));
        $this->assertSame($reason ? 1 : 0, $list->json('counts.late'));
        $this->as($this->admin)->getJson("/api/v1/admin/orders/$id")->assertJsonPath('data.late', $reason);
    }

    // ---- Helpers ----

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

    /** Places a real order through the M04 API. */
    private function order(int $quantity = 1, ?string $coupon = null, string $payment = 'cod'): int
    {
        $this->as($this->customer)->postJson('/api/v1/cart/items', ['variant_id' => $this->variant->id, 'quantity' => $quantity])->assertCreated();

        return $this->as($this->customer)->postJson('/api/v1/checkout', [
            'customer_name' => 'Khách Test', 'customer_phone' => '0901234567', 'payment_method' => $payment, 'coupon_code' => $coupon,
            'shipping_address' => ['line1' => '12 Lê Lợi', 'city' => 'Huế'],
        ])->assertCreated()->json('data.id');
    }

    private function transferOrder(int $quantity = 1): int
    {
        config(['bank_transfer' => ['bank' => 'Test Bank', 'account_number' => '0123', 'account_name' => 'SHOP TEST']]);

        return $this->order($quantity, payment: 'bank_transfer');
    }

    private function received(?User $actor, int $id): TestResponse
    {
        return $this->as($actor)->postJson("/api/v1/admin/orders/$id/transfer");
    }

    private function move(?User $actor, int $id, string $status, array $data = []): TestResponse
    {
        return $this->as($actor)->patchJson("/api/v1/admin/orders/$id/status", ['status' => $status, ...$data]);
    }

    private function assign(?User $actor, int $id, ?int $staffId): TestResponse
    {
        return $this->as($actor)->patchJson("/api/v1/admin/orders/$id/assignee", ['user_id' => $staffId]);
    }

    private function answer(?User $actor, int $id, bool $approve, ?string $note = null): TestResponse
    {
        return $this->as($actor)->postJson("/api/v1/admin/orders/$id/cancel-request", ['approve' => $approve, 'note' => $note]);
    }

    private function cancel(?User $actor, int $id, ?string $reason = null): TestResponse
    {
        return $this->as($actor)->postJson("/api/v1/my/orders/$id/cancel", ['reason' => $reason]);
    }

    private function stock(): int
    {
        return $this->variant->inventory()->value('quantity');
    }
}
