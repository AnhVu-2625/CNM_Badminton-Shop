<?php

namespace App\Modules\CartCheckout\Database\Seeders;

use App\Modules\CartCheckout\Services\CouponService;
use App\Modules\Promotions\Models\Promotion;
use Illuminate\Database\Seeder;

class ModuleSeeder extends Seeder
{
    public function run(): void
    {
        Promotion::where('name', 'Chào khách mới')->first()
            ?->conditions()->firstOrCreate(['condition_type' => CouponService::NEW_CUSTOMER]);
    }
}
