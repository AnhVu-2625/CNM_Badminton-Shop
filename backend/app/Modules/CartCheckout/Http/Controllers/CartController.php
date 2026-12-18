<?php

namespace App\Modules\CartCheckout\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\CartCheckout\Models\Cart;
use App\Modules\CartCheckout\Models\CartItem;
use App\Modules\Catalog\Models\ProductVariant;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class CartController extends Controller
{
    public function show(Request $request)
    {
        [$cart,$token] = $this->resolve($request, true);
        $cart->load(['items.variant.product', 'items.variant.inventory']);

        return response()->json(['data' => $cart, 'cart_token' => $token]);
    }

    public function addItem(Request $request)
    {
        $data = $request->validate(['variant_id' => 'required|exists:product_variants,id', 'quantity' => 'nullable|integer|min:1']);
        [$cart,$token] = $this->resolve($request, true);
        $variant = ProductVariant::with('product')->findOrFail($data['variant_id']);
        $qty = $data['quantity'] ?? 1;
        $item = CartItem::firstOrNew(['cart_id' => $cart->id, 'variant_id' => $variant->id]);
        $item->quantity = ($item->exists ? $item->quantity : 0) + $qty;
        $item->unit_price = $variant->price;
        $item->save();
        $cart->load(['items.variant.product', 'items.variant.inventory']);

        return response()->json(['data' => $cart, 'cart_token' => $token, 'message' => 'Đã thêm vào giỏ hàng.'], 201);
    }

    public function updateItem(Request $request, $id)
    {
        $data = $request->validate(['quantity' => 'required|integer|min:1']);
        [$cart,$token] = $this->resolve($request, false);
        abort_unless($cart, 404);
        $item = CartItem::where('cart_id', $cart->id)->findOrFail($id);
        $item->update(['quantity' => $data['quantity']]);
        $cart->load(['items.variant.product', 'items.variant.inventory']);

        return response()->json(['data' => $cart, 'cart_token' => $token]);
    }

    public function removeItem(Request $request, $id)
    {
        [$cart,$token] = $this->resolve($request, false);
        abort_unless($cart, 404);
        CartItem::where('cart_id', $cart->id)->where('id', $id)->delete();
        $cart->load(['items.variant.product', 'items.variant.inventory']);

        return response()->json(['data' => $cart, 'cart_token' => $token]);
    }

    private function resolve(Request $request, bool $create): array
    {
        $user = $request->user();
        if ($user) {
            $cart = $create ? Cart::firstOrCreate(['user_id' => $user->id]) : Cart::where('user_id', $user->id)->first();

            return [$cart, null];
        }
        $token = $request->header('X-Cart-Token') ?: $request->query('cart_token') ?: $request->input('cart_token');
        if (! $token && $create) {
            $token = Str::uuid()->toString();
        }
        $cart = null;
        if ($token) {
            $cart = $create ? Cart::firstOrCreate(['session_token' => $token]) : Cart::where('session_token', $token)->first();
        }

        return [$cart, $token];
    }
}
