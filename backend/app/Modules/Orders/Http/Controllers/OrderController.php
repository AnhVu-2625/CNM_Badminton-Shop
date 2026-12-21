<?php

namespace App\Modules\Orders\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\CartCheckout\Services\CheckoutService;
use App\Modules\Orders\Models\Order;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class OrderController extends Controller
{
    public function myOrders(Request $request)
    {
        $orders = Order::with('items')->where('user_id', $request->user()->id)->orderByDesc('id')->paginate(10);

        return response()->json($orders);
    }

    public function myOrderShow(Request $request, $id)
    {
        $order = Order::with(['items', 'payments', 'shipment'])->where('user_id', $request->user()->id)->findOrFail($id);

        return response()->json(['data' => $order]);
    }

    public function cancelMyOrder(Request $request, CheckoutService $checkout, $id)
    {
        return DB::transaction(function () use ($request, $checkout, $id) {
            // Re-read under lock: two quick cancel clicks must not return the stock twice.
            $order = Order::where('user_id', $request->user()->id)->lockForUpdate()->findOrFail($id);
            if (! in_array($order->status, ['pending', 'confirmed'])) {
                return response()->json(['message' => 'Không thể hủy đơn ở trạng thái hiện tại.'], 422);
            }
            $checkout->release($order, $request->user());
            $order->update(['status' => 'cancelled', 'cancelled_at' => now()]);

            return response()->json(['message' => 'Đã hủy đơn hàng.']);
        });
    }

    public function adminIndex(Request $request)
    {
        $q = Order::with('items')->orderByDesc('id');
        if ($s = $request->query('status')) {
            $q->where('status', $s);
        }
        if ($code = $request->query('q')) {
            $q->where(fn ($w) => $w->where('code', 'like', "%$code%")->orWhere('customer_name', 'like', "%$code%")->orWhere('customer_phone', 'like', "%$code%"));
        }

        return response()->json($q->paginate(15));
    }

    public function adminShow($id)
    {
        return response()->json(['data' => Order::with(['items', 'payments', 'shipment', 'user:id,name,email'])->findOrFail($id)]);
    }

    public function updateStatus(Request $request, $id)
    {
        $data = $request->validate(['status' => 'required|in:pending,confirmed,processing,shipping,completed,cancelled,returned']);
        $order = Order::findOrFail($id);
        $order->update(['status' => $data['status'], 'confirmed_at' => $data['status'] === 'confirmed' ? now() : $order->confirmed_at]);

        return response()->json(['data' => $order, 'message' => 'Cập nhật trạng thái thành công.']);
    }
}
