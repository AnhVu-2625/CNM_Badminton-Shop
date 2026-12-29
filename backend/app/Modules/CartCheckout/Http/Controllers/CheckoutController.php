<?php

namespace App\Modules\CartCheckout\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\CartCheckout\Models\Cart;
use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\BadmintonUtilities\Services\Stringing;
use App\Modules\Orders\Models\Order;
use App\Modules\Orders\Models\OrderItem;
use App\Modules\Promotions\Services\CouponCalculator;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class CheckoutController extends Controller
{
    public function checkout(Request $request)
    {
        $data = $request->validate([
            'customer_name' => 'required|string|max:120',
            'customer_email' => 'nullable|email',
            'customer_phone' => 'required|string|max:20',
            'shipping_address' => 'required|array',
            'shipping_address.line1' => 'required|string|max:255',
            'shipping_address.city' => 'required|string|max:120',
            'note' => 'nullable|string',
            'payment_method' => 'required|in:cod,bank_transfer,stripe',
            'coupon_code' => 'nullable|string',
            'items' => 'nullable|array', // guest can pass items directly
            'items.*.variant_id' => 'required_with:items|integer|exists:product_variants,id',
            'items.*.stringing' => 'nullable|array',
            'items.*.quantity' => 'required_with:items|integer|min:1',
        ]);

        $user = $request->user('sanctum');
        $items = $data['items'] ?? null;
        if (! $items) {
            $cart = $this->resolveCart($request, false);
            if (! $cart || $cart->items->isEmpty()) {
                return response()->json(['message' => 'Giỏ hàng trống.'], 422);
            }
            $items = $cart->items->map(fn ($i) => ['variant_id' => $i->variant_id, 'quantity' => $i->quantity, 'stringing' => $i->stringing, 'cart_price' => $i->unit_price])->all();
        }

        $order = DB::transaction(function () use ($data, $user, $items, $request) {
            $subtotal = 0;
            $lines = [];
            foreach ($items as $it) {
                $variant = ProductVariant::with(['product', 'inventory'])->lockForUpdate()->findOrFail($it['variant_id']);
                $qty = (int) $it['quantity'];
                $inv = $variant->inventory;
                $available = ($inv?->quantity ?? 0) - ($inv?->reserved_quantity ?? 0);
                if ($qty > $available) {
                    abort(422, "Sản phẩm {$variant->product->name} không đủ tồn kho.");
                }
                $service = Stringing::quote($variant, $it['stringing'] ?? null, $qty);
                $unit = $variant->price + ($service['extra'] ?? 0);
                if ($service && isset($it['cart_price']) && $unit != $it['cart_price']) {
                    abort(422, 'Giá căng cước đã thay đổi. Vui lòng cập nhật giỏ hàng.');
                }
                $line = $unit * $qty;
                $subtotal += $line;
                $lines[] = compact('variant', 'qty', 'unit', 'line', 'service');
            }
            $discount = app(CouponCalculator::class)->discountFor($data['coupon_code'] ?? null, $subtotal);
            $shipping = $subtotal >= 1000000 ? 0 : 30000;
            $total = max(0, $subtotal - $discount + $shipping);
            $order = Order::create([
                'code' => 'ORD-'.now()->format('Ymd').'-'.Str::upper(Str::random(6)),
                'user_id' => $user?->id, 'customer_name' => $data['customer_name'], 'customer_email' => $data['customer_email'] ?? $user?->email,
                'customer_phone' => $data['customer_phone'], 'shipping_address' => $data['shipping_address'], 'note' => $data['note'] ?? null,
                'status' => 'pending', 'payment_status' => $data['payment_method'] === 'stripe' ? 'pending' : 'unpaid', 'payment_method' => $data['payment_method'],
                'subtotal' => $subtotal, 'discount_amount' => $discount, 'shipping_fee' => $shipping, 'total' => $total,
                'coupon_code' => $data['coupon_code'] ?? null, 'source' => 'online', 'placed_at' => now(),
            ]);
            foreach ($lines as $l) {
                OrderItem::create([
                    'order_id' => $order->id, 'product_id' => $l['variant']->product_id, 'variant_id' => $l['variant']->id,
                    'product_name' => $l['variant']->product->name, 'variant_name' => $l['variant']->name, 'sku' => $l['variant']->sku,
                    'quantity' => $l['qty'], 'unit_price' => $l['unit'], 'line_total' => $l['line'], 'stringing' => $l['service'],
                ]);
                // decrement now for non-stripe; stripe should be decremented on confirmed webhook in production-hardening phase
                if ($data['payment_method'] !== 'stripe') {
                    Stringing::move($l['variant']->id, -$l['qty'], $order, $user?->id);
                }
                if ($l['service']) {
                    Stringing::move($l['service']['variant_id'], -$l['qty'], $order, $user?->id);
                }
            }
            $cart = $this->resolveCart($request, false);
            if ($cart) {
                $cart->items()->delete();
            }

            return $order->load('items');
        });

        return response()->json(['data' => $order, 'message' => 'Đặt hàng thành công.'], 201);
    }

    private function resolveCart(Request $request, bool $create = true): ?Cart
    {
        $user = $request->user('sanctum');
        if ($user) {
            return $create ? Cart::firstOrCreate(['user_id' => $user->id]) : Cart::with('items.variant.product')->where('user_id', $user->id)->first();
        }
        $token = $request->header('X-Cart-Token') ?? $request->query('cart_token');
        if (! $token) {
            return null;
        }

        return $create ? Cart::firstOrCreate(['session_token' => $token]) : Cart::with('items.variant.product')->where('session_token', $token)->first();
    }
}
