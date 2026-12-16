<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\{Cart,CartItem,Order,OrderItem,ProductVariant,Inventory,StockTransaction,Coupon};
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class OrderController extends Controller
{
    public function checkout(Request $request)
    {
        $data = $request->validate([
            'customer_name'=>'required|string|max:120',
            'customer_email'=>'nullable|email',
            'customer_phone'=>'required|string|max:20',
            'shipping_address'=>'required|array',
            'shipping_address.line1'=>'required|string|max:255',
            'shipping_address.city'=>'required|string|max:120',
            'note'=>'nullable|string',
            'payment_method'=>'required|in:cod,bank_transfer,stripe',
            'coupon_code'=>'nullable|string',
            'items'=>'nullable|array', // guest can pass items directly
            'items.*.variant_id'=>'required_with:items|integer|exists:product_variants,id',
            'items.*.quantity'=>'required_with:items|integer|min:1',
        ]);

        $user = $request->user();
        $items = $data['items'] ?? null;
        if (!$items) {
            $cart = $this->resolveCart($request, false);
            if (!$cart || $cart->items->isEmpty()) return response()->json(['message'=>'Giỏ hàng trống.'],422);
            $items = $cart->items->map(fn($i)=>['variant_id'=>$i->variant_id,'quantity'=>$i->quantity])->all();
        }

        $order = DB::transaction(function () use ($data,$user,$items,$request) {
            $subtotal = 0; $lines = [];
            foreach ($items as $it) {
                $variant = ProductVariant::with(['product','inventory'])->lockForUpdate()->findOrFail($it['variant_id']);
                $qty = (int)$it['quantity'];
                $inv = $variant->inventory;
                $available = ($inv?->quantity ?? 0) - ($inv?->reserved_quantity ?? 0);
                if ($qty > $available) abort(422, "Sản phẩm {$variant->product->name} không đủ tồn kho.");
                $unit = $variant->price;
                $line = $unit * $qty; $subtotal += $line;
                $lines[] = compact('variant','qty','unit','line','inv');
            }
            $discount = $this->discountFor($data['coupon_code'] ?? null, $subtotal);
            $shipping = $subtotal >= 1000000 ? 0 : 30000;
            $total = max(0, $subtotal - $discount + $shipping);
            $order = Order::create([
                'code'=>'ORD-'.now()->format('Ymd').'-'.Str::upper(Str::random(6)),
                'user_id'=>$user?->id,'customer_name'=>$data['customer_name'],'customer_email'=>$data['customer_email'] ?? $user?->email,
                'customer_phone'=>$data['customer_phone'],'shipping_address'=>$data['shipping_address'],'note'=>$data['note'] ?? null,
                'status'=>'pending','payment_status'=>$data['payment_method']==='stripe' ? 'pending':'unpaid','payment_method'=>$data['payment_method'],
                'subtotal'=>$subtotal,'discount_amount'=>$discount,'shipping_fee'=>$shipping,'total'=>$total,
                'coupon_code'=>$data['coupon_code'] ?? null,'source'=>'online','placed_at'=>now(),
            ]);
            foreach ($lines as $l) {
                OrderItem::create([
                    'order_id'=>$order->id,'product_id'=>$l['variant']->product_id,'variant_id'=>$l['variant']->id,
                    'product_name'=>$l['variant']->product->name,'variant_name'=>$l['variant']->name,'sku'=>$l['variant']->sku,
                    'quantity'=>$l['qty'],'unit_price'=>$l['unit'],'line_total'=>$l['line']
                ]);
                // decrement now for non-stripe; stripe should be decremented on confirmed webhook in production-hardening phase
                if ($data['payment_method'] !== 'stripe') {
                    $l['inv']->decrement('quantity', $l['qty']);
                    StockTransaction::create(['variant_id'=>$l['variant']->id,'inventory_id'=>$l['inv']->id,'type'=>'sale','quantity'=>-$l['qty'],'reference_type'=>'order','reference_id'=>$order->id,'performed_by'=>$user?->id,'created_at'=>now()]);
                }
            }
            $cart = $this->resolveCart($request,false);
            if ($cart) $cart->items()->delete();
            return $order->load('items');
        });

        return response()->json(['data'=>$order,'message'=>'Đặt hàng thành công.'],201);
    }

    public function myOrders(Request $request)
    {
        $orders = Order::with('items')->where('user_id',$request->user()->id)->orderByDesc('id')->paginate(10);
        return response()->json($orders);
    }
    public function myOrderShow(Request $request,$id)
    {
        $order = Order::with(['items','payments','shipment'])->where('user_id',$request->user()->id)->findOrFail($id);
        return response()->json(['data'=>$order]);
    }
    public function cancelMyOrder(Request $request,$id)
    {
        $order = Order::with('items.variant.inventory')->where('user_id',$request->user()->id)->findOrFail($id);
        if (!in_array($order->status,['pending','confirmed'])) return response()->json(['message'=>'Không thể hủy đơn ở trạng thái hiện tại.'],422);
        DB::transaction(function () use ($order,$request) {
            foreach ($order->items as $it) {
                if ($it->variant?->inventory && $order->payment_method !== 'stripe') {
                    $it->variant->inventory->increment('quantity',$it->quantity);
                    StockTransaction::create(['variant_id'=>$it->variant_id,'inventory_id'=>$it->variant->inventory->id,'type'=>'return','quantity'=>$it->quantity,'reference_type'=>'order_cancel','reference_id'=>$order->id,'performed_by'=>$request->user()->id,'created_at'=>now()]);
                }
            }
            $order->update(['status'=>'cancelled','cancelled_at'=>now()]);
        });
        return response()->json(['message'=>'Đã hủy đơn hàng.']);
    }

    public function adminIndex(Request $request)
    {
        $q = Order::with('items')->orderByDesc('id');
        if ($s = $request->query('status')) $q->where('status',$s);
        if ($code = $request->query('q')) $q->where(fn($w)=>$w->where('code','like',"%$code%")->orWhere('customer_name','like',"%$code%")->orWhere('customer_phone','like',"%$code%"));
        return response()->json($q->paginate(15));
    }
    public function adminShow($id) { return response()->json(['data'=>Order::with(['items','payments','shipment','user:id,name,email'])->findOrFail($id)]); }
    public function updateStatus(Request $request,$id)
    {
        $data = $request->validate(['status'=>'required|in:pending,confirmed,processing,shipping,completed,cancelled,returned']);
        $order = Order::findOrFail($id); $order->update(['status'=>$data['status'],'confirmed_at'=>$data['status']==='confirmed'?now():$order->confirmed_at]);
        return response()->json(['data'=>$order,'message'=>'Cập nhật trạng thái thành công.']);
    }

    private function resolveCart(Request $request, bool $create=true): ?Cart
    {
        $user = $request->user();
        if ($user) return $create ? Cart::firstOrCreate(['user_id'=>$user->id]) : Cart::with('items.variant.product')->where('user_id',$user->id)->first();
        $token = $request->header('X-Cart-Token') ?? $request->query('cart_token');
        if (!$token) return null;
        return $create ? Cart::firstOrCreate(['session_token'=>$token]) : Cart::with('items.variant.product')->where('session_token',$token)->first();
    }

    private function discountFor(?string $code, float $subtotal): float
    {
        if (!$code) return 0;
        $coupon = Coupon::with('promotion')->where('code',$code)->where('is_active',true)->first();
        $promo = $coupon?->promotion;
        if (!$promo || !$promo->is_active) return 0;
        if ($promo->starts_at && $promo->starts_at->isFuture()) return 0;
        if ($promo->ends_at && $promo->ends_at->isPast()) return 0;
        if ($subtotal < (float)$promo->min_order_amount) return 0;
        $discount = $promo->type === 'percent' ? $subtotal * ((float)$promo->value/100) : (float)$promo->value;
        return min($discount, $subtotal);
    }
}
