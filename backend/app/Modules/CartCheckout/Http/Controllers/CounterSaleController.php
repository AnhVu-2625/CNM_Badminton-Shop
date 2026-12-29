<?php

namespace App\Modules\CartCheckout\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\CartCheckout\Exceptions\CartException;
use App\Modules\CartCheckout\Http\Requests\CounterSaleRequest;
use App\Modules\CartCheckout\Services\CounterSale;
use App\Modules\Orders\Services\UnpaidOrders;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Selling at the counter: admins, and employees with the use_pos permission. */
class CounterSaleController extends Controller
{
    public function __construct(private CounterSale $counter) {}

    public function products(Request $request, UnpaidOrders $unpaid): JsonResponse
    {
        $this->counter->authorize($request->user());
        $data = $request->validate(['q' => 'nullable|string|max:100']);
        $unpaid->expire(); // Overdue transfers give their stock back.

        return response()->json(['data' => $this->counter->products($data['q'] ?? null)]);
    }

    public function store(CounterSaleRequest $request): JsonResponse
    {
        $key = $request->header('Idempotency-Key');
        if ($key !== null && ! preg_match('/^[\w-]{8,64}$/', $key)) {
            throw new CartException('INVALID_KEY', 'Yêu cầu tạo đơn không hợp lệ. Vui lòng tải lại trang.');
        }
        [$order, $created] = $this->counter->place($request->user(), $request->validated(), $key);

        return response()->json([
            'data' => [
                ...$order->only(['id', 'code', 'customer_name', 'customer_phone', 'payment_method', 'placed_at']),
                'total' => (int) $order->total,
                'items' => $order->items->map->only(['variant_id', 'product_name', 'variant_name', 'quantity', 'line_total']),
            ],
            'message' => "Đã tạo đơn {$order->code}.",
        ], $created ? 201 : 200);
    }
}
