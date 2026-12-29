<?php

namespace App\Modules\Orders\Http\Controllers;

use App\Modules\BadmintonUtilities\Services\Stringing;
use App\Http\Controllers\Controller;
use App\Modules\Inventory\Models\StockTransaction;
use App\Modules\Orders\Models\Order;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class OrderController extends Controller
{
    public function myOrders(Request $request)
    {
        $orders = Order::with(['items', 'stringReminder'])->where('user_id', $request->user()->id)->orderByDesc('id')->paginate(10);

        $rackets = DB::table('racket_specs')->pluck('product_id');
        foreach ($orders as $order) {
            $order->can_remind = $order->items->contains(fn ($i) => $i->stringing || $rackets->contains($i->product_id));
        }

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
            $order = Order::with('items.variant.inventory')->lockForUpdate()->findOrFail($order->id);
            if ($order->items->contains(fn ($item) => $item->stringing !== null)) {
                Stringing::cancel($order, $request->user()->id);
                return;
            }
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
        $order = DB::transaction(function () use ($request, $id, $data) {
            $order = Order::with('items')->lockForUpdate()->findOrFail($id);
            $next = $data['status'];
            if ($order->items->contains(fn ($item) => $item->stringing !== null)) {
                if ($next === 'cancelled') {
                    Stringing::cancel($order, $request->user()->id);
                    return $order;
                }
                abort_if(in_array($order->status, ['cancelled', 'returned']) ||
                    ($next === 'pending' && $order->status !== 'pending'), 422, 'Không thể mở lại đơn căng cước.');
            }
            $order->update(['status' => $next, 'confirmed_at' => $next === 'confirmed' ? now() : $order->confirmed_at]);
            if ($next === 'completed' && $order->user_id && Stringing::eligible($order)) {
                $reminder = $order->stringReminder()->firstOrNew();
                $reminder->completed_at ??= now();
                $reminder->reschedule();
            }
            return $order;
        });

        return response()->json(['data' => $order, 'message' => 'Cập nhật trạng thái thành công.']);
    }
}
