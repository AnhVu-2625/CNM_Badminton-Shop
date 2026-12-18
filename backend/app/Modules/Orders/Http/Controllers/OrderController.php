<?php

namespace App\Modules\Orders\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Inventory\Models\StockTransaction;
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

    public function cancelMyOrder(Request $request, $id)
    {
        $order = Order::with('items.variant.inventory')->where('user_id', $request->user()->id)->findOrFail($id);
        if (! in_array($order->status, ['pending', 'confirmed'])) {
            return response()->json(['message' => 'Không thể hủy đơn ở trạng thái hiện tại.'], 422);
        }
        DB::transaction(function () use ($order, $request) {
            foreach ($order->items as $it) {
                if ($it->variant?->inventory && $order->payment_method !== 'stripe') {
                    $it->variant->inventory->increment('quantity', $it->quantity);
                    StockTransaction::create(['variant_id' => $it->variant_id, 'inventory_id' => $it->variant->inventory->id, 'type' => 'return', 'quantity' => $it->quantity, 'reference_type' => 'order_cancel', 'reference_id' => $order->id, 'performed_by' => $request->user()->id, 'created_at' => now()]);
                }
            }
            $order->update(['status' => 'cancelled', 'cancelled_at' => now()]);
        });

        return response()->json(['message' => 'Đã hủy đơn hàng.']);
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
