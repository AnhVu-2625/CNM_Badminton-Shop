<?php

namespace App\Modules\Reviews\Database\Seeders;

use App\Modules\Authentication\Models\User;
use App\Modules\Orders\Models\OrderItem;
use App\Modules\Reviews\Models\Review;
use Illuminate\Database\Seeder;

class ModuleSeeder extends Seeder
{
    public function run(): void
    {
        $item = OrderItem::with('order')->whereHas('order', fn ($query) => $query->where('status', 'completed'))->first();
        if (! $item || ! $item->order?->user_id || ! $item->product_id) {
            return;
        }

        $user = User::find($item->order->user_id);
        if (! $user) {
            return;
        }

        Review::firstOrCreate(
            ['user_id' => $user->id, 'order_item_id' => $item->id],
            [
                'product_id' => $item->product_id,
                'rating' => 5,
                'content' => 'Sản phẩm chính hãng, đóng gói cẩn thận và giao nhanh. Rất đáng tiền!',
                'images' => [],
                'status' => 'approved',
            ]
        );
    }
}
