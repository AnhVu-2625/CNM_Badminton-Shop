<?php

namespace App\Modules\BadmintonUtilities\Services;

use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Inventory\Models\Inventory;
use App\Modules\Inventory\Models\StockTransaction;
use App\Modules\Orders\Models\Order;
use Illuminate\Support\Facades\DB;

class Stringing
{
    public static function options()
    {
        return DB::table('string_options as s')->join('product_variants as v', 'v.id', '=', 's.variant_id')
            ->join('products as p', 'p.id', '=', 'v.product_id')->join('inventories as i', 'i.variant_id', '=', 'v.id')
            ->whereNull('p.deleted_at')->whereNull('v.deleted_at')->where('p.status', 'active')->where('v.is_active', true)
            ->whereColumn('i.quantity', '>', 'i.reserved_quantity')
            ->select('s.variant_id', 's.fee', 'p.name', 'v.sku', 'v.price', 'i.quantity', 'i.reserved_quantity');
    }

    public static function quote(ProductVariant $variant, ?array $input, int $qty): ?array
    {
        if ($input === null) {
            return null;
        }
        $data = validator($input, ['variant_id' => 'required|integer', 'kg' => 'required|numeric|decimal:0,1|between:1,20'])->validate();
        $max = DB::table('racket_specs')->where('product_id', $variant->product_id)->value('max_kg');
        abort_unless($max && $variant->is_active && $variant->product?->status === 'active' && $variant->product->category?->slug === 'vot-cau-long', 422, 'Vợt không hỗ trợ căng cước.');
        abort_if($data['kg'] > $max, 422, "Vượt mức căng tối đa $max kg.");
        $s = self::options()->where('s.variant_id', $data['variant_id'])->first();
        abort_unless($s && $s->quantity - $s->reserved_quantity >= $qty, 422, 'Loại cước không khả dụng hoặc không đủ tồn kho.');

        return ['variant_id' => $s->variant_id, 'name' => $s->name, 'sku' => $s->sku, 'kg' => (float) $data['kg'],
            'fee' => $s->fee, 'price' => (float) $s->price, 'extra' => $s->price + $s->fee];
    }

    public static function eligible(Order $order): bool
    {
        return $order->items->contains(fn ($i) => $i->stringing !== null)
            || DB::table('racket_specs')->whereIn('product_id', $order->items->pluck('product_id'))->exists();
    }

    // Called under the checkout/cancellation transaction. A string can also be a regular cart line.
    public static function move(int $variantId, int $delta, Order $order, ?int $actor): void
    {
        $inv = Inventory::where('variant_id', $variantId)->lockForUpdate()->firstOrFail();
        abort_if($delta < 0 && $inv->quantity - $inv->reserved_quantity < -$delta, 422, 'Không đủ hàng trong kho.');
        $inv->increment('quantity', $delta);
        StockTransaction::create(['variant_id' => $variantId, 'inventory_id' => $inv->id, 'quantity' => $delta,
            'type' => $delta < 0 ? 'sale' : 'return', 'reference_type' => $delta < 0 ? 'order' : 'order_cancel',
            'reference_id' => $order->id, 'performed_by' => $actor, 'created_at' => now()]);
    }

    public static function cancel(Order $order, int $actor): void
    {
        abort_unless($order->status === 'pending' && ! $order->confirmed_at, 422, 'Đơn căng cước chỉ được hủy trước xác nhận.');
        foreach ($order->items as $line) {
            if ($order->payment_method !== 'stripe') {
                self::move($line->variant_id, $line->quantity, $order, $actor);
            }
            if ($line->stringing) {
                self::move($line->stringing['variant_id'], $line->quantity, $order, $actor);
            }
        }
        $order->update(['status' => 'cancelled', 'cancelled_at' => now()]);
    }
}
