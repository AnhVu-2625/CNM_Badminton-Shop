<?php

namespace App\Modules\CartCheckout\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Authentication\Models\User;
use App\Modules\CartCheckout\Exceptions\CartException;
use App\Modules\CartCheckout\Http\Requests\CheckoutRequest;
use App\Modules\CartCheckout\Services\BankTransfer;
use App\Modules\CartCheckout\Services\CartService;
use App\Modules\CartCheckout\Services\CheckoutService;
use App\Modules\Orders\Services\UnpaidOrders;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Customers only: the route middleware refuses guests (401) and staff (403). */
class CheckoutController extends Controller
{
    public function __construct(
        private CheckoutService $checkout,
        private CartService $carts,
        private BankTransfer $transfer,
        private UnpaidOrders $unpaid,
    ) {}

    public function preview(Request $request): JsonResponse
    {
        $data = $request->validate(['coupon_code' => 'nullable|string|max:60', ...CheckoutRequest::CHOSEN_LINES]);
        $chosen = isset($data['variant_ids']) ? array_map(intval(...), $data['variant_ids']) : null;

        return response()->json(['data' => $this->checkout->preview($this->customer($request), $data['coupon_code'] ?? null, $chosen)]);
    }

    public function checkout(CheckoutRequest $request): JsonResponse
    {
        $key = $request->idempotencyKey('Yêu cầu đặt hàng không hợp lệ. Vui lòng tải lại trang.');
        [$order, $created] = $this->checkout->place($this->customer($request), $request->validated(), $key);

        return response()->json([
            'data' => [...$order->toArray(), 'bank_transfer' => $this->transfer->instructions($order)],
            'message' => 'Đặt hàng thành công.',
        ], $created ? 201 : 200);
    }

    private function customer(Request $request): User
    {
        $user = $request->user();
        if ($user->status !== 'active') {
            throw new CartException('ACCOUNT_LOCKED', 'Tài khoản đã bị khóa.', 403);
        }
        $this->unpaid->expire();
        $this->carts->mergeGuestCart($user, $request->header('X-Cart-Token'));

        return $user;
    }
}
