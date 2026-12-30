<?php

namespace App\Modules\CartCheckout\Tests\Feature;

use App\Modules\Authentication\Models\User;
use App\Modules\CartCheckout\Services\CouponService;
use App\Modules\CartCheckout\Services\GoldenHour;
use App\Modules\Promotions\Models\Coupon;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/** Suggested codes and golden hours. Times are on the shop's clock (UTC+7). */
class CouponOfferTest extends TestCase
{
    use CartTestHelpers;
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->at('2026-12-21 09:00');
        $this->seed();
        $this->variant = $this->variant('CAU-VC-MA-ong-12-qua'); // 560.000₫, 40 in stock
    }

    public function test_offers_list_usable_codes_first_then_locked_then_upcoming(): void
    {
        $customer = $this->customerWithCart(1);
        $offers = $this->offers($customer);
        $this->assertSame(
            [['BADMINTON10', 'ready'], ['WELCOME150', 'locked'], ['SMASH100', 'locked'], ['GIOVANG50', 'upcoming'], ['TRUA30', 'upcoming']],
            array_map(fn ($offer) => [$offer['code'], $offer['state']], $offers),
        );
        $this->assertSame([56000, 1440000], [$offers[0]['discount'], $offers[2]['missing']]);
        $this->assertSame('19:00 hôm nay', $offers[3]['golden_hour']['starts']);

        $this->at('2026-12-21 21:30');
        $golden = collect($this->offers($customer))->firstWhere('code', 'GIOVANG50');
        $this->assertSame(['ready', 1800], [$golden['state'], $golden['golden_hour']['closes_in']]);
    }

    #[DataProvider('eveningClock')]
    public function test_golden_code_only_works_inside_its_hours(string $time, bool $works): void
    {
        $customer = $this->customerWithCart(1);
        $this->at("2026-12-21 $time");
        $preview = $this->as($customer)->getJson('/api/v1/checkout?coupon_code=giovang50')->assertOk()->assertJsonPath('data.coupon.valid', $works);
        $order = $this->as($customer)->postJson('/api/v1/checkout', $this->form(['coupon_code' => 'GIOVANG50']));
        if ($works) {
            $order->assertCreated()->assertJsonPath('data.coupon_code', 'GIOVANG50');
            $this->assertEquals(50000, $order->json('data.discount_amount'));

            return;
        }
        $order->assertStatus(422)->assertJsonPath('code', 'COUPON_INVALID');
        $this->assertStringContainsString('19:00–22:00', $preview->json('data.coupon.message'));
        $this->assertSame([0, 40], [$this->coupon('GIOVANG50')->used_count, $this->stock()]);
    }

    public static function eveningClock(): array
    {
        return [['18:59:59', false], ['19:00:00', true], ['21:59:59', true], ['22:00:00', false]];
    }

    public function test_golden_code_is_used_once_per_evening_and_again_the_next_day(): void
    {
        $this->at('2026-12-21 20:00');
        $customer = $this->customerWithCart(1);
        $this->buy($customer)->assertCreated();
        $this->assertNotContains('GIOVANG50', array_column($this->offers($customer), 'code'));
        $this->add1($customer);
        $this->assertStringContainsString('giờ vàng hôm nay', $this->buy($customer)->assertStatus(422)->json('message'));

        $this->at('2026-12-22 20:00');
        $this->buy($customer)->assertCreated();
    }

    public function test_golden_hours_can_be_limited_to_days_and_run_past_midnight(): void
    {
        $promotion = $this->coupon('GIOVANG50')->promotion;
        $promotion->conditions()->update(['condition_value' => json_encode(['from' => '22:00', 'to' => '01:00', 'days' => [6]])]);
        foreach (['2026-12-26 21:59' => false, '2026-12-26 22:00' => true, '2026-12-27 00:59' => true, '2026-12-27 01:00' => false, '2026-12-27 23:00' => false] as $time => $open) {
            $this->at($time); // 26/12/2026 is a Saturday
            $this->assertSame($open, GoldenHour::of($promotion->fresh())->isOpen(), $time);
        }
        $this->at('2026-12-21 09:00');
        $this->assertSame('22:00 ngày 26/12', GoldenHour::of($promotion->fresh())->startText());
    }

    public function test_codes_a_customer_cannot_use_or_that_are_unlisted_are_not_suggested(): void
    {
        $customer = $this->customerWithCart(1);
        $this->coupon('SMASH100')->promotion->conditions()->create(['condition_type' => CouponService::UNLISTED]);
        $this->coupon('TRUA30')->update(['used_count' => 300]);
        $this->assertSame(['BADMINTON10', 'WELCOME150', 'GIOVANG50'], array_column($this->offers($customer), 'code'));

        // The welcome code disappears once the account has an order; an unlisted code still works when typed.
        $this->as($customer)->postJson('/api/v1/checkout', $this->form())->assertCreated();
        $this->add1($customer, 4);
        $this->assertSame(['WELCOME150', 'GIOVANG50'], array_column($this->offers($customer), 'code'));
        $this->as($customer)->getJson('/api/v1/checkout?coupon_code=SMASH100')->assertJsonPath('data.coupon.valid', true);
    }

    private function at(string $shopTime): void
    {
        $this->travelTo(CarbonImmutable::parse($shopTime, 'Asia/Ho_Chi_Minh')->utc());
    }

    private function offers(User $customer): array
    {
        return $this->as($customer)->getJson('/api/v1/checkout')->assertOk()->json('data.offers');
    }

    private function coupon(string $code): Coupon
    {
        return Coupon::where('code', $code)->firstOrFail();
    }

    private function add1(User $customer, int $quantity = 1): void
    {
        $this->as($customer)->postJson('/api/v1/cart/items', ['variant_id' => $this->variant->id, 'quantity' => $quantity])->assertCreated();
    }

    private function buy(User $customer)
    {
        return $this->as($customer)->postJson('/api/v1/checkout', $this->form(['coupon_code' => 'GIOVANG50']));
    }
}
