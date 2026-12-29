<?php

namespace App\Modules\CartCheckout\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Authentication\Models\User;
use App\Modules\CartCheckout\Exceptions\CartException;
use App\Modules\CartCheckout\Http\Requests\CartItemRequest;
use App\Modules\CartCheckout\Models\Cart;
use App\Modules\CartCheckout\Services\CartService;
use App\Modules\Orders\Services\UnpaidOrders;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Open to guests (X-Cart-Token) and customers (Bearer token). Staff accounts do not shop. */
class CartController extends Controller
{
    public function __construct(private CartService $carts) {}

    public function show(Request $request, UnpaidOrders $unpaid): JsonResponse
    {
        $unpaid->expire();
        $user = $this->user($request);
        if ($user && ! $user->hasRole('CUSTOMER')) {
            // The storefront header asks for the cart on every page, so staff get an empty one, not an error.
            return $this->respond(null, null);
        }

        return $this->respond(...$this->resolve($request, $user));
    }

    public function addItem(CartItemRequest $request): JsonResponse
    {
        [$cart, $token, $merged] = $this->resolveForWrite($request, create: true);
        $this->carts->add($cart, $request->integer('variant_id'), $request->integer('quantity', 1), $request->validated('stringing'));

        return $this->respond($cart, $token, $merged, 'Đã thêm vào giỏ hàng.', 201);
    }

    public function updateItem(CartItemRequest $request, string $id): JsonResponse
    {
        [$cart, $token, $merged] = $this->resolveForWrite($request);
        $this->carts->update($cart, (int) $id, $request->integer('quantity'));

        return $this->respond($cart, $token, $merged);
    }

    public function removeItem(Request $request, string $id): JsonResponse
    {
        [$cart, $token, $merged] = $this->resolveForWrite($request);
        $cart->items()->whereKey((int) $id)->delete();

        return $this->respond($cart, $token, $merged);
    }

    public function clear(Request $request): JsonResponse
    {
        [$cart, $token, $merged] = $this->resolveForWrite($request);
        $cart->items()->delete();

        return $this->respond($cart, $token, $merged);
    }

    /** These routes are public, so the Sanctum guard must be asked explicitly. */
    private function user(Request $request): ?User
    {
        $user = $request->user('sanctum');
        if ($user && $user->status !== 'active') {
            throw new CartException('ACCOUNT_LOCKED', 'Tài khoản đã bị khóa.', 403);
        }

        return $user;
    }

    /** @return array{0: ?Cart, 1: ?string, 2: int} cart, guest token, number of guest lines just merged */
    private function resolve(Request $request, ?User $user): array
    {
        $token = $request->header('X-Cart-Token');
        if ($user) {
            // First cart request after login carries both identities: that is when the guest cart moves over.
            $merged = $this->carts->mergeGuestCart($user, $token);

            return [$this->carts->forCustomer($user), null, $merged];
        }
        $token = $this->carts->guestToken($token);

        return [$this->carts->forGuest($token), $token, 0];
    }

    private function resolveForWrite(Request $request, bool $create = false): array
    {
        $user = $this->user($request);
        if ($user && ! $user->hasRole('CUSTOMER')) {
            throw new CartException('CUSTOMER_ONLY', 'Tài khoản quản trị không dùng giỏ hàng. Vui lòng đăng nhập tài khoản khách hàng.', 403);
        }
        [$cart, $token, $merged] = $this->resolve($request, $user);
        $cart ??= $create ? $this->carts->open($user, $token) : null;

        return [$cart ?? throw new CartException('CART_NOT_FOUND', 'Giỏ hàng không còn tồn tại.', 404), $token, $merged];
    }

    private function respond(?Cart $cart, ?string $token, int $merged = 0, ?string $message = null, int $status = 200): JsonResponse
    {
        return response()->json([
            'data' => $this->carts->payload($cart),
            'cart_token' => $token,
            'merged_lines' => $merged,
            ...($message ? ['message' => $message] : []),
        ], $status);
    }
}
