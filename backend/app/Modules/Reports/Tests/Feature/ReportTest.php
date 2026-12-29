<?php

namespace App\Modules\Reports\Tests\Feature;

use App\Modules\Authentication\Models\User;
use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Inventory\Models\Inventory;
use App\Modules\Inventory\Models\StockTransaction;
use App\Modules\Orders\Models\Order;
use App\Modules\ProductApprovals\Models\ProductApprovalRequest;
use App\Modules\UserManagement\Models\Permission;
use App\Modules\UserManagement\Models\Role;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

class ReportTest extends TestCase
{
    use RefreshDatabase;

    private const REPORTS = ['sales', 'stock', 'export', 'export?type=stock'];

    private User $admin;

    private User $staff;

    private User $customer;

    private ProductVariant $shuttles;

    private int $number = 0;

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo('2026-12-21 05:00:00'); // noon in Vietnam
        $this->seed();
        Order::query()->forceDelete(); // start from a shop without sales
        $this->admin = User::where('username', 'admin')->firstOrFail();
        $this->staff = User::where('username', 'staff')->firstOrFail();
        $this->customer = User::where('username', 'customer')->firstOrFail();
        $this->shuttles = ProductVariant::where('sku', 'CAU-VC-MA-ong-12-qua')->firstOrFail(); // 560.000₫, 40 in stock
    }

    // ---- Who may see what ----

    public function test_guests_customers_and_staff_cannot_open_reports_or_exports(): void
    {
        foreach (self::REPORTS as $path) {
            $this->report(null, $path)->assertUnauthorized();
            $this->report($this->customer, $path)->assertForbidden();
            $this->report($this->staff, $path)->assertForbidden()->assertJsonPath('code', 'ADMIN_ONLY');
            $this->report($this->admin, $path)->assertOk();
        }
        // The refusal comes first, so wrong filters tell an outsider nothing.
        $this->report($this->staff, 'sales?from=nope')->assertForbidden();
        $this->dashboard(null)->assertUnauthorized();
        $this->dashboard($this->customer)->assertForbidden();
    }

    public function test_a_report_permission_on_the_employee_role_does_not_open_shop_revenue(): void
    {
        Role::where('name', 'EMPLOYEE')->first()->permissions()->attach(Permission::where('name', 'view_reports')->value('id'));
        $this->report($this->staff, 'sales')->assertForbidden();
    }

    public function test_locked_accounts_are_refused_even_with_a_valid_token(): void
    {
        $this->admin->update(['status' => 'locked']);
        $this->staff->update(['status' => 'locked']);
        $this->report($this->admin, 'sales')->assertForbidden()->assertJsonPath('code', 'ACCOUNT_LOCKED');
        $this->dashboard($this->staff)->assertForbidden();
    }

    // ---- Revenue ----

    public function test_only_completed_and_fully_paid_orders_count_as_revenue(): void
    {
        $this->sale(100000);
        $this->sale(200000, ['discount_amount' => 20000, 'shipping_fee' => 30000, 'total' => 210000]);
        foreach ([
            ['status' => 'cancelled', 'payment_status' => 'unpaid'], ['status' => 'cancelled', 'payment_status' => 'paid'],
            ['payment_status' => 'refunded'], ['payment_status' => 'partial_refund'], ['payment_status' => 'unpaid'],
            ['status' => 'returned'], ['status' => 'shipping'], ['status' => 'pending', 'payment_status' => 'paid'],
        ] as $other) {
            $this->sale(1000000, $other);
        }
        $this->sale(5000000)->delete();

        $data = $this->report($this->admin, 'sales')->assertOk()->json('data');
        $this->assertSame(['total' => 310000, 'orders' => 2, 'average' => 155000, 'goods' => 300000, 'discount' => 20000, 'shipping' => 30000], $data['revenue']);
        $this->assertSame(10, $data['orders']['total']);
        $this->assertSame($data['orders']['total'], array_sum($data['orders']['by_status']));
        $this->assertSame([
            'cancelled' => ['orders' => 2, 'total' => 2000000], 'needs_refund' => ['orders' => 1, 'total' => 1000000],
            'refunded' => ['orders' => 1, 'total' => 1000000], 'partial_refund' => ['orders' => 1, 'total' => 1000000],
        ], $data['orders']['excluded']);
    }

    public function test_refunding_a_completed_order_takes_it_out_of_the_revenue(): void
    {
        $order = $this->sale(100000);
        $this->assertRevenue(100000);
        $order->update(['payment_status' => 'refunded']);
        $this->assertRevenue(0);
    }

    public function test_days_start_at_midnight_in_vietnam(): void
    {
        $this->sale(1, ['completed_at' => '2026-12-19 16:59:59']); // 19th, 23:59:59
        $this->sale(10, ['completed_at' => '2026-12-19 17:00:00']); // 20th, 00:00:00
        $this->sale(100, ['completed_at' => '2026-12-20 16:59:59']); // 20th, 23:59:59
        $this->sale(1000, ['completed_at' => '2026-12-20 17:00:00']); // 21st, 00:00:00

        $this->assertRevenue(110, 'from=2026-12-20&to=2026-12-20');
        $this->assertRevenue(1111, 'from=2026-12-19&to=2026-12-21');
        $series = $this->report($this->admin, 'sales?from=2026-12-18&to=2026-12-21')->json('data.series');
        $this->assertSame([['2026-12-18', 0], ['2026-12-19', 1], ['2026-12-20', 110], ['2026-12-21', 1000]], array_map(fn ($d) => [$d['date'], $d['revenue']], $series));
    }

    public function test_revenue_follows_the_completion_day_and_order_counts_the_order_day(): void
    {
        $this->sale(100000, ['created_at' => '2026-11-30 05:00:00', 'completed_at' => '2026-12-02 05:00:00']);
        $november = $this->report($this->admin, 'sales?from=2026-11-01&to=2026-11-30')->json('data');
        $december = $this->report($this->admin, 'sales?from=2026-12-01&to=2026-12-21')->json('data');
        $this->assertSame([0, 1], [$november['revenue']['total'], $november['orders']['total']]);
        $this->assertSame([100000, 0], [$december['revenue']['total'], $december['orders']['total']]);
    }

    public function test_old_orders_without_a_completion_time_use_the_order_day(): void
    {
        $this->sale(100000, ['completed_at' => null, 'created_at' => '2026-12-09 18:00:00']);
        $this->assertRevenue(100000, 'from=2026-12-10&to=2026-12-10');
        $this->assertRevenue(0, 'from=2026-12-09&to=2026-12-09');
    }

    public function test_empty_periods_return_zeros_for_every_day(): void
    {
        $data = $this->report($this->admin, 'sales')->assertOk()->json('data');
        $this->assertSame(['from' => '2026-11-22', 'to' => '2026-12-21', 'group' => 'day'], $data['period']);
        $this->assertSame(['total' => 0, 'orders' => 0, 'average' => 0, 'goods' => 0, 'discount' => 0, 'shipping' => 0], $data['revenue']);
        $this->assertCount(30, $data['series']);
        $this->assertSame([], $data['top_products']);
        $this->assertCount(1, $this->csv('revenue'));
    }

    public function test_long_periods_are_grouped_by_month_without_losing_money(): void
    {
        $this->sale(100, ['completed_at' => '2026-10-31 17:00:00']); // 1 November in Vietnam
        $this->sale(20, ['completed_at' => '2026-11-15 05:00:00']);
        $this->sale(3);
        $data = $this->report($this->admin, 'sales?from=2026-10-01&to=2026-12-21')->json('data');
        $this->assertSame('month', $data['period']['group']);
        $this->assertSame([['2026-10', 0], ['2026-11', 120], ['2026-12', 3]], array_map(fn ($m) => [$m['date'], $m['revenue']], $data['series']));
        $this->assertSame($data['revenue']['total'], array_sum(array_column($data['series'], 'revenue')));
    }

    public function test_wrong_filters_are_rejected(): void
    {
        foreach (['from=2026-13-01', 'to=21/12/2026', 'from=2026-12-21&to=2026-12-20', 'from=2025-12-20&to=2026-12-21', 'from=2027-01-01', 'from[]=2026-12-01'] as $bad) {
            $this->report($this->admin, "sales?$bad")->assertStatus(422);
        }
        $this->report($this->admin, 'export?type=users')->assertStatus(422)->assertJsonPath('message', 'Loại báo cáo không hợp lệ.');
        $this->report($this->admin, 'stock?per_page=500')->assertStatus(422);
        $this->report($this->admin, 'sales?from=2025-12-21&to=2026-12-21')->assertOk(); // exactly 366 days
    }

    // ---- Best sellers ----

    public function test_best_sellers_use_revenue_orders_only_and_survive_renaming(): void
    {
        $other = ProductVariant::where('product_id', '!=', $this->shuttles->product_id)->firstOrFail();
        $this->line($this->sale(560000), $this->shuttles, 1, 'Tên cũ');
        $this->line($this->sale(1680000), $this->shuttles, 3, 'Tên mới');
        $this->line($this->sale(100000), $other, 2, 'Khác');
        $this->line($this->sale(100000, ['status' => 'cancelled']), $other, 50, 'Khác');

        $top = $this->report($this->admin, 'sales')->json('data.top_products');
        $this->assertCount(2, $top);
        $this->assertSame([$this->shuttles->product_id, 4, 2240000, 2], [$top[0]['product_id'], $top[0]['quantity'], $top[0]['sales'], $top[0]['orders']]);
        $this->assertSame(2, $top[1]['quantity']);
        $this->assertCount(3, $this->csv('products'));
    }

    // ---- Comparison, weeks, busy hours, leaders ----

    public function test_the_period_is_compared_with_the_same_number_of_days_before_it(): void
    {
        $this->sale(300, ['completed_at' => '2026-12-20 05:00:00']);
        $this->sale(200, ['completed_at' => '2026-12-14 05:00:00']);
        $this->sale(9, ['completed_at' => '2026-12-07 05:00:00']); // one day too early
        $data = $this->report($this->admin, 'sales?from=2026-12-15&to=2026-12-21')->json('data');
        $this->assertSame([300, 200], [$data['revenue']['total'], $data['previous']['revenue']['total']]);
        $this->assertSame(['2026-12-08', '2026-12-14'], [$data['previous']['from'], $data['previous']['to']]);
    }

    public function test_six_weeks_run_from_monday_to_the_end_of_the_period(): void
    {
        $this->sale(5, ['completed_at' => '2026-12-20 16:59:59']); // Sunday
        $this->sale(7, ['completed_at' => '2026-12-20 17:00:00']); // Monday in Vietnam
        $weeks = $this->report($this->admin, 'sales?from=2026-12-21&to=2026-12-21')->json('data.weeks');
        $this->assertCount(6, $weeks);
        $this->assertSame('2026-11-16', $weeks[0]['from']);
        $this->assertSame(['from' => '2026-12-14', 'to' => '2026-12-20', 'revenue' => 5, 'orders' => 1], $weeks[4]);
        $this->assertSame(['from' => '2026-12-21', 'to' => '2026-12-21', 'revenue' => 7, 'orders' => 1], $weeks[5]);
    }

    public function test_busy_hours_and_delivery_places_use_shop_time_and_the_checkout_address(): void
    {
        $court = ['line1' => 'Sân A', 'line2' => 'Sân cầu lông', 'city' => 'Huế'];
        $this->sale(1, ['created_at' => '2026-12-18 11:00:00', 'shipping_address' => $court]); // Friday 18:00
        $this->sale(1, ['created_at' => '2026-12-18 10:59:59']); // Friday 17:59
        $this->sale(1, ['created_at' => '2026-12-19 17:00:00']); // Sunday 00:00
        $this->sale(1, ['created_at' => '2026-12-20 04:00:00', 'source' => 'pos', 'payment_method' => 'pos_cash']); // Sunday 11:00
        $data = $this->report($this->admin, 'sales')->json('data');
        $this->assertSame([[0, 0, 0, 0, 0, 0, 1], [0, 0, 0, 0, 0, 0, 1], [0, 0, 0, 0, 1, 0, 0], [0, 0, 0, 0, 1, 0, 0]], $data['rush_hours']);
        $this->assertSame(['court' => 1, 'home' => 2], $data['delivery']);
        $this->assertSame(['cod' => 3, 'pos_cash' => 1], $data['orders']['by_payment']);
    }

    public function test_leaders_are_ranked_by_money_with_stock_and_growth(): void
    {
        $racket = ProductVariant::whereHas('product.category', fn ($q) => $q->where('slug', 'vot-cau-long'))->firstOrFail();
        $this->line($this->sale(1), $this->shuttles, 5, 'Cầu');
        $this->line($this->sale(1, ['completed_at' => '2026-11-10 05:00:00']), $this->shuttles, 2, 'Cầu');
        $order = $this->sale(1);
        $this->line($order, $racket, 1, 'Vợt');
        $order->items()->update(['line_total' => 9000000]);
        Inventory::where('variant_id', $this->shuttles->id)->update(['quantity' => 4, 'reserved_quantity' => 1, 'min_stock' => 5]);

        $leaders = $this->report($this->admin, 'sales')->json('data.leaders');
        $this->assertSame([['Vợt', 'gear', 9000000, 0], ['Cầu', 'other', 2800000, 1120000]],
            array_map(fn ($p) => [$p['name'], $p['group'], $p['sales'], $p['previous_sales']], $leaders));
        $this->assertSame(['sellable' => 3, 'variants' => 1, 'low' => 1], $leaders[1]['stock']);
        $this->assertSame($this->shuttles->product->sku, $leaders[1]['sku']);
    }

    // ---- Real orders, all actors ----

    public function test_figures_follow_a_real_order_from_checkout_to_completion(): void
    {
        $id = $this->placeOrder(2);
        $this->dashboard($this->staff)->assertJsonPath('data.orders.new', 1)->assertJsonPath('data.orders.mine', 0);
        $this->dashboard($this->admin)->assertJsonPath('data.orders.new', 1)->assertJsonPath('data.today', ['revenue' => 0, 'orders' => 1]);
        foreach ([['confirmed'], ['shipping', ['carrier' => 'GHN']], ['completed']] as $step) {
            $this->as($this->staff)->patchJson("/api/v1/admin/orders/$id/status", ['status' => $step[0], ...($step[1] ?? [])])->assertOk();
        }
        $total = (int) Order::find($id)->total;
        $this->assertGreaterThan(0, $total);
        $this->dashboard($this->admin)->assertJsonPath('data.today.revenue', $total)->assertJsonPath('data.month.revenue.total', $total)
            ->assertJsonPath('data.top_products.0.quantity', 2)->assertJsonPath('data.orders.new', 0);
        $this->assertRevenue($total);
        $this->dashboard($this->staff)->assertJsonPath('data.orders.new', 0)->assertJsonPath('data.orders.list', []);

        $sold = collect($this->report($this->admin, 'stock?per_page=50')->json('data'))->firstWhere('sku', $this->shuttles->sku);
        $this->assertSame([38, 0, 2], [$sold['quantity'], $sold['moved_in'], $sold['moved_out']]);
    }

    public function test_exported_revenue_adds_up_to_the_report_and_the_orders(): void
    {
        foreach ([100000, 250000, 990000] as $total) {
            $this->sale($total);
        }
        $this->sale(777000, ['status' => 'cancelled', 'payment_status' => 'paid']);
        $expected = (int) Order::where('status', 'completed')->where('payment_status', 'paid')->sum('total');

        $revenue = $this->csv('revenue');
        $this->assertCount(4, $revenue);
        $this->assertSame($expected, (int) array_sum(array_column(array_slice($revenue, 1), 10)));
        $this->assertRevenue($expected);
        // The order export lists everything placed, and marks what counted.
        $orders = $this->csv('orders');
        $this->assertCount(5, $orders);
        $this->assertSame($expected, (int) array_sum(array_column(array_slice($orders, 1), 10)));
    }

    // ---- Export ----

    public function test_csv_opens_in_excel_uses_shop_time_and_cannot_carry_formulas(): void
    {
        $this->sale(100000, ['customer_name' => '=HYPERLINK("http://x","y")', 'created_at' => '2026-12-20 18:30:00', 'completed_at' => '2026-12-20 19:00:00']);
        $this->sale(100000, ['customer_name' => 'Đỗ "Tý", Huế']);
        $response = $this->report($this->admin, 'export?type=revenue&from=2026-12-21&to=2026-12-21')->assertOk()
            ->assertHeader('Content-Type', 'text/csv; charset=UTF-8')->assertDownload('doanh-thu_2026-12-21_2026-12-21.csv');
        $this->assertStringStartsWith("\u{FEFF}", $response->streamedContent());

        $rows = $this->csv('revenue', '&from=2026-12-21&to=2026-12-21');
        $this->assertSame(['2026-12-21 01:30', '2026-12-21 02:00', '\'=HYPERLINK("http://x","y")'], array_slice($rows[1], 1, 3));
        $this->assertSame('Đỗ "Tý", Huế', $rows[2][3]);
    }

    public function test_export_reads_large_periods_in_batches(): void
    {
        $row = $this->sale(1000)->getAttributes();
        unset($row['id']);
        foreach (array_chunk(range(1, 1200), 100) as $chunk) {
            DB::table('orders')->insert(array_map(fn ($i) => [...$row, 'code' => "BULK-$i"], $chunk));
        }
        DB::enableQueryLog();
        $rows = $this->csv('revenue');
        $selects = array_filter(DB::getQueryLog(), fn ($q) => str_contains($q['query'], 'from "orders"') && str_contains($q['query'], 'completed_at'));
        $this->assertCount(1202, $rows);
        $this->assertCount(1201, array_unique(array_column(array_slice($rows, 1), 0)));
        $this->assertCount(3, $selects);
    }

    // ---- Stock ----

    public function test_low_stock_uses_sellable_stock_and_ignores_products_no_longer_sold(): void
    {
        Inventory::query()->update(['quantity' => 50, 'min_stock' => 5]);
        $this->assertSame(0, $this->report($this->admin, 'stock')->json('low_count'));

        $inventory = $this->shuttles->inventory;
        $inventory->update(['quantity' => 10, 'reserved_quantity' => 5]); // 5 left to sell: at the limit
        $this->report($this->admin, 'stock?low=1')->assertJsonPath('total', 1)->assertJsonPath('low_count', 1)
            ->assertJsonPath('data.0.sku', $this->shuttles->sku)->assertJsonPath('data.0.sellable', 5)->assertJsonPath('data.0.low', true);
        $this->dashboard($this->staff)->assertJsonPath('data.low_stock.count', 1);
        $inventory->update(['quantity' => 11]);
        $this->assertSame(0, $this->report($this->admin, 'stock')->json('low_count'));

        $inventory->update(['quantity' => 0]);
        Product::whereKey($this->shuttles->product_id)->update(['status' => 'inactive']);
        $list = $this->report($this->admin, 'stock?per_page=50')->assertJsonPath('low_count', 0);
        $this->assertFalse(collect($list->json('data'))->firstWhere('sku', $this->shuttles->sku)['low']);
        $this->assertCount(Inventory::count() + 1, $this->csv('stock'));
    }

    // ---- Employee dashboard ----

    public function test_employee_dashboard_shows_own_work_and_no_money_totals(): void
    {
        $colleague = User::factory()->create(['status' => 'active']);
        $colleague->roles()->attach(Role::where('name', 'EMPLOYEE')->value('id'));
        $open = ['status' => 'pending', 'payment_status' => 'unpaid', 'completed_at' => null];
        $free = $this->sale(100000, $open);
        $mine = $this->sale(100000, [...$open, 'status' => 'confirmed', 'assigned_to' => $this->staff->id, 'cancel_requested_at' => now()]);
        $this->sale(100000, [...$open, 'assigned_to' => $colleague->id]);
        $this->sale(100000, [...$open, 'payment_method' => 'stripe', 'payment_status' => 'pending']); // nobody can process it yet
        $this->sale(900000);
        $this->request($this->staff, 'approved');
        $this->request($this->staff, 'rejected');
        $this->request($colleague, 'pending');

        $response = $this->dashboard($this->staff)->assertOk()->assertJsonPath('data.role', 'staff');
        $this->assertSame(['role', 'orders', 'low_stock', 'approvals', 'activity', 'can_sell'], array_keys($response->json('data')));
        $orders = $response->json('data.orders');
        $this->assertSame([1, 1, 1], [$orders['new'], $orders['mine'], $orders['cancel_requests']]);
        $this->assertSame([$mine->id, $free->id], array_column($orders['list'], 'id'));
        $this->assertStringNotContainsString('revenue', $response->content());
        $approvals = $response->json('data.approvals');
        $this->assertSame([0, 1, 1], [$approvals['pending'], $approvals['approved'], $approvals['rejected']]);
        $this->assertSame([$this->staff->name], array_values(array_unique(array_column($approvals['list'], 'submitter'))));

        $this->dashboard($colleague)->assertJsonPath('data.orders.mine', 1)->assertJsonPath('data.approvals.pending', 1);
        $this->dashboard($this->admin)->assertJsonPath('data.role', 'admin')->assertJsonPath('data.orders.new', 2)->assertJsonPath('data.approvals.pending', 1);
    }

    public function test_parts_of_the_employee_dashboard_follow_their_permissions(): void
    {
        $role = Role::where('name', 'EMPLOYEE')->first();
        foreach (['manage_orders' => 'orders', 'manage_inventory' => 'low_stock', 'manage_products' => 'approvals'] as $permission => $part) {
            $id = Permission::where('name', $permission)->value('id');
            $role->permissions()->detach($id);
            $this->assertNull($this->dashboard($this->staff)->assertOk()->json("data.$part"));
            $role->permissions()->attach($id);
            $this->assertNotNull($this->dashboard($this->staff)->json("data.$part"));
        }
    }

    // ---- Operations dashboard ----

    public function test_todays_revenue_comes_with_yesterdays_for_the_admin_only(): void
    {
        $this->sale(300000);
        $this->sale(200000, ['completed_at' => now()->subDay()]);
        $this->sale(900000, ['completed_at' => now()->subDays(2)]);
        $this->dashboard($this->admin)->assertJsonPath('data.today.revenue', 300000)->assertJsonPath('data.yesterday.revenue', 200000);
        $this->assertNull($this->dashboard($this->staff)->json('data.yesterday'));
    }

    public function test_the_delivery_station_lists_the_longest_wait_first_and_only_visible_orders(): void
    {
        $colleague = User::factory()->create(['status' => 'active']);
        $colleague->roles()->attach(Role::where('name', 'EMPLOYEE')->value('id'));
        $open = ['payment_status' => 'unpaid', 'completed_at' => null];
        $late = $this->sale(100000, [...$open, 'status' => 'confirmed', 'confirmed_at' => now()->subHour()]);
        $early = $this->sale(100000, [...$open, 'status' => 'confirmed', 'confirmed_at' => now()->subHours(5)]);
        $this->line($early, $this->shuttles, 3, 'Cầu lông');
        $moving = $this->sale(100000, [...$open, 'status' => 'shipping']);
        $moving->shipment()->create(['carrier' => 'GHN', 'tracking_code' => 'GHN-1', 'status' => 'shipping', 'shipped_at' => now()]);
        $this->sale(100000, [...$open, 'status' => 'shipping', 'assigned_to' => $colleague->id]);

        $station = $this->dashboard($this->staff)->json('data.orders.delivery');
        $this->assertSame([2, 1], [$station['waiting'], $station['moving']]);
        $this->assertSame([$early->id, $late->id], array_column($station['next'], 'id'));
        $this->assertSame(3, $station['next'][0]['items']);
        $this->assertSame(['GHN', 'GHN-1'], [$station['shipping'][0]['carrier'], $station['shipping'][0]['tracking_code']]);
        $this->dashboard($this->admin)->assertJsonPath('data.orders.delivery.moving', 2);
    }

    public function test_the_activity_log_mixes_modules_newest_first_and_hides_other_peoples_work(): void
    {
        $id = $this->placeOrder(1);
        $this->travel(5)->minutes();
        $this->as($this->admin)->patchJson("/api/v1/admin/orders/$id/status", ['status' => 'confirmed'])->assertOk();
        $this->travel(5)->minutes();
        StockTransaction::create([
            'variant_id' => $this->shuttles->id, 'inventory_id' => $this->shuttles->inventory->id, 'type' => 'import',
            'quantity' => 20, 'performed_by' => $this->staff->id, 'created_at' => now(),
        ]);
        $this->travel(5)->minutes();
        $this->request($this->staff, 'pending');

        $log = $this->dashboard($this->admin)->json('data.activity');
        $this->assertSame(['submitted', 'import', 'confirmed', 'placed'], array_slice(array_column($log, 'action'), 0, 4));
        $this->assertSame([$this->staff->name, 20], [$log[1]['actor'], $log[1]['quantity']]);
        $this->assertSame([$id, $this->admin->name], [$log[2]['order']['id'], $log[2]['actor']]);

        $this->assertSame(['import', 'confirmed', 'placed'], array_slice(array_column($this->dashboard($this->staff)->json('data.activity'), 'action'), 0, 3));
        $colleague = User::factory()->create(['status' => 'active']);
        Order::whereKey($id)->update(['assigned_to' => $colleague->id]);
        $this->assertSame([], array_filter(array_column($this->dashboard($this->staff)->json('data.activity'), 'order')));
    }

    // ---- Helpers ----

    private function as(?User $user): static
    {
        $this->app['auth']->forgetGuards();
        $this->flushHeaders();

        return $user ? $this->withToken($user->createToken('test')->plainTextToken) : $this;
    }

    private function report(?User $user, string $path): TestResponse
    {
        return $this->as($user)->getJson("/api/v1/admin/reports/$path");
    }

    private function dashboard(?User $user): TestResponse
    {
        return $this->as($user)->getJson('/api/v1/admin/dashboard/stats');
    }

    private function assertRevenue(int $expected, string $query = ''): void
    {
        $this->assertSame($expected, $this->report($this->admin, "sales?$query")->assertOk()->json('data.revenue.total'));
    }

    /** @return list<list<string>> header included */
    private function csv(string $type, string $query = ''): array
    {
        $content = $this->report($this->admin, "export?type=$type$query")->assertOk()->streamedContent();

        return array_map(fn ($line) => str_getcsv($line, escape: ''), explode("\n", trim(substr($content, 3))));
    }

    /** A completed, paid order of today unless told otherwise. */
    private function sale(int $amount, array $change = []): Order
    {
        $order = new Order;
        $order->forceFill([
            'code' => 'T-'.++$this->number, 'user_id' => $this->customer->id, 'customer_name' => 'Khách Test', 'customer_phone' => '0901234567',
            'shipping_address' => ['line1' => '12 Lê Lợi', 'city' => 'Huế'], 'status' => 'completed', 'payment_status' => 'paid', 'payment_method' => 'cod',
            'subtotal' => $amount, 'discount_amount' => 0, 'shipping_fee' => 0, 'total' => $amount,
            'placed_at' => now(), 'created_at' => now(), 'completed_at' => now(), ...$change,
        ])->save();

        return $order;
    }

    private function line(Order $order, ProductVariant $variant, int $quantity, string $name): void
    {
        $order->items()->create([
            'product_id' => $variant->product_id, 'variant_id' => $variant->id, 'product_name' => $name, 'sku' => $variant->sku,
            'quantity' => $quantity, 'unit_price' => 560000, 'line_total' => 560000 * $quantity,
        ]);
    }

    private function request(User $by, string $status): void
    {
        ProductApprovalRequest::create(['submitted_by' => $by->id, 'type' => 'create', 'status' => $status, 'proposed_data' => ['name' => 'Vợt mới'], 'submitted_at' => now()]);
    }

    /** Places a real order through the M04 API. */
    private function placeOrder(int $quantity): int
    {
        $this->as($this->customer)->postJson('/api/v1/cart/items', ['variant_id' => $this->shuttles->id, 'quantity' => $quantity])->assertCreated();

        return $this->as($this->customer)->postJson('/api/v1/checkout', [
            'customer_name' => 'Khách Test', 'customer_phone' => '0901234567', 'payment_method' => 'cod',
            'shipping_address' => ['line1' => '12 Lê Lợi', 'city' => 'Huế'],
        ])->assertCreated()->json('data.id');
    }
}
