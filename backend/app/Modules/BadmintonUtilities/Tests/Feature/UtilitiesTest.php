<?php

namespace App\Modules\BadmintonUtilities\Tests\Feature;

use App\Modules\Authentication\Models\User;
use App\Modules\BadmintonUtilities\Services\SendReminders;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class UtilitiesTest extends TestCase
{
    use DatabaseTransactions;

    private const ROOT = '/api/v1/';

    private const ADDRESS = ['customer_name' => 'M14', 'customer_phone' => '0912345678', 'shipping_address' => ['city' => 'HCM', 'line1' => 'Test'], 'payment_method' => 'cod'];

    private int $stringId;

    private int $racket;

    protected function setUp(): void
    {
        parent::setUp();
        if (DB::getDriverName() !== 'pgsql' || ! str_starts_with(DB::getDatabaseName(), 'm14_check_')) {
            $this->markTestSkipped('Requires seeded m14_check_* PostgreSQL copy.');
        }
        $this->stringId = DB::table('string_options')->orderBy('id')->value('variant_id');
        $this->racket = DB::table('product_variants')->where('product_id', DB::table('products')->where('sku', 'VOT-YX-100ZZ')->value('id'))->min('id');
    }

    private function asUser($name)
    {
        Auth::forgetGuards();
        $this->withToken(User::where('username', $name)->firstOrFail()->createToken('check')->plainTextToken);
    }

    private function line($kg = 12)
    {
        return ['variant_id' => $this->racket, 'quantity' => 2, 'stringing' => ['variant_id' => $this->stringId, 'kg' => $kg, 'fee' => 0]];
    }

    private function stock()
    {
        return DB::table('inventories')->where('variant_id', $this->stringId);
    }

    public function test_advice(): void
    {
        $url = self::ROOT.'utilities/';
        $a = ['level' => 'advanced', 'style' => 'attack', 'strength' => 'strong', 'budget' => 5000000];
        $rows = $this->postJson($url.'quiz', $a)->assertOk()->assertJsonCount(3, 'data')->json('data');
        $this->postJson(self::ROOT.'chatbot/message', ['message' => 'chọn vợt nâng cao tấn công tay mạnh dưới 5 triệu'])->assertSee($rows[0]['name']);
        $this->postJson($url.'quiz', ['budget' => 1] + $a)->assertJsonCount(0, 'data');
        $ids = array_column($rows, 'id');
        $this->getJson($url.'compare?'.http_build_query(['ids' => $ids]))->assertOk()->assertJsonCount(4, 'data.0.radar');
        $this->getJson($url.'compare?ids[]=1&ids[]=1')->assertUnprocessable();
        $brand = DB::table('brands')->where('name', 'Yonex')->value('id');
        $this->getJson($url."size?brand_id=$brand&cm=25")->assertJsonPath('data.eu', '39.0');
        $this->getJson($url."size?brand_id=$brand&cm=39")->assertUnprocessable();
        $this->getJson($url.'products/'.$ids[0])->assertJsonCount(4, 'related');
        $this->stock()->update(['reserved_quantity' => DB::raw('quantity')]);
        $this->getJson($url.'products/'.$ids[0])->assertJsonCount(3, 'related');
        $this->postJson($url.'quote', $this->line())->assertUnprocessable();
        DB::table('inventories')->whereIn('variant_id', DB::table('product_variants')->where('product_id', $ids[0])->select('id'))->update(['quantity' => 0]);
        $this->postJson($url.'quiz', $a)->assertJsonCount(2, 'data');
    }

    public function test_comparison_and_shoe_budget(): void
    {
        $url = self::ROOT.'utilities/';
        $catalog = $this->getJson($url.'options')->assertOk()->json('comparison');
        $shoes = array_column($catalog['shoes'], 'id');
        $rackets = array_column($catalog['rackets'], 'id');
        $this->assertGreaterThanOrEqual(3, count($shoes));
        $this->getJson($url.'compare?'.http_build_query(['type' => 'shoes', 'ids' => array_slice($shoes, 0, 3)]))
            ->assertOk()->assertJsonCount(3, 'data');
        foreach ([[$shoes[0]], [$shoes[0], $shoes[0]], [$shoes[0], $rackets[0]], [$shoes[0], $shoes[1], $shoes[2], $rackets[0]]] as $ids) {
            $this->getJson($url.'compare?'.http_build_query(['type' => 'shoes', 'ids' => $ids]))->assertUnprocessable();
        }
        $brand = DB::table('brands')->where('name', 'Yonex')->value('id');
        $size = $url."size?brand_id=$brand&cm=26&budget=";
        $this->getJson($size.'3290000')->assertJsonCount(1, 'matches')->assertJsonPath('matches.0.variants.0.size', '40');
        $this->getJson($size.'3289999')->assertJsonCount(0, 'matches');
        DB::table('inventories')->update(['reserved_quantity' => DB::raw('quantity')]);
        $this->getJson($size.'3290000')->assertJsonCount(0, 'matches');
        $this->getJson($url.'compare?'.http_build_query(['ids' => array_slice($rackets, 0, 2)]))->assertJsonCount(2, 'data');
        $this->getJson($url.'compare?'.http_build_query(['type' => 'shoes', 'ids' => array_slice($shoes, 0, 2)]))->assertJsonCount(2, 'data');
    }

    public function test_cart_checkout_cancel_and_inventory(): void
    {
        $this->asUser('customer');
        $before = $this->stock()->value('quantity');
        $this->postJson(self::ROOT.'utilities/quote', $this->line(13.1))->assertUnprocessable();
        $this->postJson(self::ROOT.'cart/items', $this->line(14))->assertUnprocessable();
        $this->postJson(self::ROOT.'cart/items', $this->line())->assertCreated()->assertJsonPath('cart_token', null);
        $this->postJson(self::ROOT.'cart/items', $this->line(11))->assertCreated()->assertJsonCount(2, 'data.items');
        $order = $this->postJson(self::ROOT.'checkout', self::ADDRESS)->assertCreated()->assertJsonPath('data.items.0.stringing.fee', 40000)->json('data');
        $this->assertEquals(4 * (4690000 + 125000 + 40000), $order['total']);
        $this->assertEquals($before - 4, $this->stock()->value('quantity'));
        $id = $order['id'];
        $this->postJson(self::ROOT."my/orders/$id/cancel")->assertOk();
        $this->postJson(self::ROOT."my/orders/$id/cancel")->assertUnprocessable();
        $this->assertEquals($before, $this->stock()->value('quantity'));
        $this->assertDatabaseHas('stock_transactions', ['reference_id' => $id, 'variant_id' => $this->stringId, 'quantity' => 4, 'type' => 'return']);
        $this->postJson(self::ROOT.'cart/items', $this->line())->assertCreated();
        $this->postJson(self::ROOT.'cart/items', $this->line(11))->assertCreated();
        $this->stock()->update(['quantity' => 3]);
        $this->postJson(self::ROOT.'checkout', self::ADDRESS)->assertUnprocessable();
        $this->assertEquals(3, $this->stock()->value('quantity'));
    }

    public function test_reprice_and_stock_rollback(): void
    {
        $this->asUser('customer');
        $stock = $this->stock()->value('quantity');
        $cart = $this->postJson(self::ROOT.'cart/items', $this->line(13))->assertCreated()->json('data');
        DB::table('string_options')->where('variant_id', $this->stringId)->increment('fee', 10000);
        $this->postJson(self::ROOT.'checkout', self::ADDRESS + ['expected_total' => $cart['summary']['total']])->assertStatus(409)->assertJsonPath('code', 'TOTAL_CHANGED');
        $this->assertEquals($stock, $this->stock()->value('quantity'));
        $this->patchJson(self::ROOT.'cart/items/'.$cart['items'][0]['id'], ['quantity' => 1])
            ->assertOk()->assertJsonPath('data.items.0.stringing.fee', 50000);
        $this->postJson(self::ROOT.'checkout', self::ADDRESS)->assertCreated()->assertJsonPath('data.items.0.stringing.fee', 50000);
        $this->assertEquals($stock - 1, $this->stock()->value('quantity'));
    }

    public function test_guest_stripe_and_staff_restoration(): void
    {
        config(['services.stripe.secret' => 'configured-for-contract-test']);
        $stock = $this->stock()->value('quantity');
        // M04 owns checkout: a guest must log in; Stripe reserves until payment succeeds.
        $this->postJson(self::ROOT.'checkout', self::ADDRESS)->assertUnauthorized();
        $this->asUser('customer');
        $this->postJson(self::ROOT.'cart/items', $this->line())->assertCreated();
        $id = $this->postJson(self::ROOT.'checkout', ['payment_method' => 'stripe'] + self::ADDRESS)->assertCreated()->json('data.id');
        $this->assertEquals($stock, $this->stock()->value('quantity'));
        $this->assertEquals(2, $this->stock()->value('reserved_quantity'));
        $this->getJson(self::ROOT."admin/orders/$id")->assertForbidden();
        $other = User::factory()->create(['status' => 'active']);
        $other->roles()->sync(User::where('username', 'customer')->firstOrFail()->roles()->pluck('roles.id'));
        Auth::forgetGuards();
        $this->withToken($other->createToken('check')->plainTextToken);
        $this->putJson(self::ROOT."utilities/reminders/$id", ['sessions' => 2, 'enabled' => true])->assertNotFound();
        $this->asUser('staff');
        $this->getJson(self::ROOT."admin/orders/$id")->assertJsonPath('data.items.0.stringing.kg', 12);
        $url = self::ROOT."admin/orders/$id/status";
        $this->patchJson($url, ['status' => 'cancelled', 'note' => 'Customer cancelled'])->assertOk();
        $this->patchJson($url, ['status' => 'cancelled', 'note' => 'Retry'])->assertStatus(409);
        $this->assertEquals($stock, $this->stock()->value('quantity'));
        $this->assertEquals(0, $this->stock()->value('reserved_quantity'));
    }

    public function test_standard_order_and_catalog_regression(): void
    {
        $this->getJson(self::ROOT.'products/yonex-astrox-100zz')->assertOk();
        $this->getJson(self::ROOT.'products?category=vot-cau-long')->assertOk();
        $this->getJson(self::ROOT.'products/not-a-valid-slug')->assertNotFound();
        $this->asUser('customer');
        $stock = $this->stock()->value('quantity');
        $this->postJson(self::ROOT.'cart/items', ['variant_id' => $this->racket, 'quantity' => 1])->assertCreated();
        $id = $this->postJson(self::ROOT.'checkout', self::ADDRESS)->assertCreated()->assertJsonPath('data.items.0.stringing', null)->json('data.id');
        $this->asUser('staff');
        $this->patchJson(self::ROOT."admin/orders/$id/status", ['status' => 'confirmed'])->assertOk();
        $this->asUser('customer');
        $this->postJson(self::ROOT."my/orders/$id/cancel", ['reason' => 'Changed mind'])->assertOk()->assertJsonPath('data.cancel', 'requested');
        $this->assertEquals($stock, $this->stock()->value('quantity'));
    }

    public function test_management(): void
    {
        $url = self::ROOT.'admin/utilities';
        $this->getJson($url)->assertUnauthorized();
        foreach (['customer', 'staff'] as $actor) {
            $this->asUser($actor);
            $this->getJson($url)->assertForbidden();
            $this->postJson($url.'/sizes', [])->assertForbidden();
        }
        $this->getJson(self::ROOT.'admin/orders')->assertOk();
        $this->asUser('admin');
        $settings = $this->getJson($url)->assertOk()->json();
        foreach (['specs', 'sizes', 'strings', 'pairs'] as $kind) {
            $row = $settings[$kind][0];
            $this->putJson("$url/$kind/".$row['id'], $row)->assertOk();
            $this->deleteJson("$url/$kind/".$row['id'])->assertNoContent();
            $this->postJson("$url/$kind", $row)->assertOk();
            $this->postJson("$url/$kind", $row)->assertUnprocessable();
        }
    }

    public function test_completion_and_reminders(): void
    {
        $this->travelTo(now()->setDate(2027, 1, 31)->startOfDay());
        $this->asUser('customer');
        $this->postJson(self::ROOT.'cart/items', $this->line())->assertCreated();
        $id = $this->postJson(self::ROOT.'checkout', self::ADDRESS)->assertCreated()->json('data.id');
        $url = self::ROOT."utilities/reminders/$id";
        $this->putJson($url, ['sessions' => 3, 'enabled' => true])->assertJsonPath('data.due_at', null);
        $this->asUser('staff');
        $status = self::ROOT."admin/orders/$id/status";
        $this->patchJson($status, ['status' => 'confirmed'])->assertOk();
        $this->patchJson($status, ['status' => 'cancelled', 'note' => 'No longer needed'])->assertStatus(409);
        $this->patchJson($status, ['status' => 'pending'])->assertUnprocessable();
        $this->asUser('customer');
        $this->postJson(self::ROOT."my/orders/$id/cancel")->assertUnprocessable();
        $this->asUser('staff');
        foreach (['shipping', 'completed'] as $step) {
            $this->patchJson($status, ['status' => $step, 'carrier' => 'GHN'])->assertOk();
        }
        $this->asUser('customer');
        foreach ([0 => 3, 1 => 2, 2 => 2, 3 => 1] as $sessions => $months) {
            $r = $this->putJson($url, ['sessions' => $sessions, 'enabled' => true])->assertOk();
            $this->assertEquals(now()->addMonthsNoOverflow($months)->toJSON(), $r->json('data.due_at'));
        }
        $this->assertSame(1, DB::table('string_reminders')->where('order_id', $id)->count());
        $send = new SendReminders;
        $send();
        $this->assertDatabaseMissing('email_deliveries', ['kind' => 'reminder']);
        $this->putJson($url, ['sessions' => 3, 'enabled' => false])->assertOk();
        $this->travel(32)->days();
        $send();
        $this->assertDatabaseMissing('email_deliveries', ['kind' => 'reminder']);
        $this->putJson($url, ['sessions' => 3, 'enabled' => true])->assertOk();
        $send();
        $send();
        $this->assertSame(1, DB::table('email_deliveries')->where('kind', 'reminder')
            ->where('recipient', User::where('username', 'customer')->value('email'))->count());
        $this->putJson($url, ['sessions' => 2, 'enabled' => true])->assertUnprocessable();
    }
}
