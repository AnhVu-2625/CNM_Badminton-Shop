<?php

namespace App\Modules\CartCheckout\Database\Seeders;

use App\Modules\CartCheckout\Services\CouponService;
use App\Modules\CartCheckout\Services\GoldenHour;
use App\Modules\Promotions\Models\Coupon;
use App\Modules\Promotions\Models\Promotion;
use Illuminate\Database\Seeder;

class ModuleSeeder extends Seeder
{
    public function run(): void
    {
        Promotion::where('name', 'Chào khách mới')->first()
            ?->conditions()->firstOrCreate(['condition_type' => CouponService::NEW_CUSTOMER]);

        $this->offer('GIOVANG50', 'Giờ vàng tối', 50000, 500000, ['from' => '19:00', 'to' => '22:00']);
        $this->offer('TRUA30', 'Giờ vàng trưa', 30000, 300000, ['from' => '11:00', 'to' => '13:00']);
        $this->offer('SMASH100', 'Đơn lớn', 100000, 2000000);
    }

    /** @param  ?array{from: string, to: string}  $hours  golden hour on the shop's clock, null for all day */
    private function offer(string $code, string $name, int $amount, int $minimum, ?array $hours = null): void
    {
        if (Coupon::where('code', $code)->exists()) {
            return; // Keep whatever the shop changed since.
        }
        $promotion = Promotion::create([
            'name' => $name,
            'type' => 'fixed',
            'value' => $amount,
            'min_order_amount' => $minimum,
            'starts_at' => now(),
            'ends_at' => now()->addMonths(3),
            'is_active' => true,
        ]);
        $promotion->coupons()->create(['code' => $code, 'is_active' => true, 'usage_limit' => 300]);
        if ($hours) {
            $promotion->conditions()->create(['condition_type' => GoldenHour::CONDITION, 'condition_value' => $hours]);
        }
    }
}
