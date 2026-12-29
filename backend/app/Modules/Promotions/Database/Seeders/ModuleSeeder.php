<?php

namespace App\Modules\Promotions\Database\Seeders;

use App\Modules\Promotions\Models\Coupon;
use App\Modules\Promotions\Models\Promotion;
use Illuminate\Database\Seeder;

class ModuleSeeder extends Seeder
{
    public function run(): void
    {
        $welcome = Promotion::firstOrCreate(
            ['name' => 'Ưu đãi đơn đầu tiên'],
            [
                'type' => 'fixed',
                'value' => 150000,
                'starts_at' => now()->subDay(),
                'ends_at' => now()->addMonths(2),
                'is_active' => true,
                'min_order_amount' => 1500000,
                'usage_limit' => 200,
                'per_user_limit' => 1,
                'description' => 'Giảm 150.000đ cho đơn từ 1.500.000đ.',
            ]
        );

        Coupon::firstOrCreate(
            ['code' => 'WELCOME150'],
            ['promotion_id' => $welcome->id, 'is_active' => true, 'usage_limit' => 200]
        );
    }
}
