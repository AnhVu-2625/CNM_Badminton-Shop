<?php

namespace App\Modules\CartCheckout\Services;

use App\Modules\Authentication\Models\CustomerAddress;
use App\Modules\Authentication\Models\User;
use App\Modules\CartCheckout\Events\OrderPlaced;
use App\Modules\CartCheckout\Exceptions\CartException;
use App\Modules\CartCheckout\Models\Cart;
use App\Modules\CartCheckout\Models\CheckoutAttempt;
use App\Modules\Inventory\Models\Inventory;
use App\Modules\Inventory\Models\StockTransaction;
use App\Modules\Orders\Models\Order;
use Illuminate\Support\Arr;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class CheckoutService
{
    private const ADDRESS_FIELDS = ['line1', 'line2', 'ward', 'district', 'city'];

    public function __construct(
        private CartService $carts,
        private CouponService $coupons,
        private PricingService $pricing,
        private PaymentOptions $payments,
    ) {}

    /** Everything the checkout page needs, with the same numbers place() will charge. */
    public function preview(User $user, ?string $couponCode, ?array $variantIds = null): array
    {
        $coupon = null;
        // payload() works out the subtotal first, then asks what the code takes off it.
        $cart = $this->carts->payload(
            $this->carts->forCustomer($user),
            function (int $subtotal) use ($user, $couponCode, &$coupon) {
                [$coupon, $discount] = $this->previewCoupon($user, $couponCode, $subtotal);

                return $discount;
            },
            $variantIds,
        );

        return [
            'cart' => $cart,
            'coupon' => $coupon,
            'offers' => $this->coupons->offers($cart['summary']['subtotal'], $user),
            'contact' => $user->only(['name', 'email', 'phone']),
            'addresses' => $user->addresses()->orderByDesc('is_default')->orderByDesc('id')->get()
                ->map(fn (CustomerAddress $a) => $a->only(['id', 'receiver_name', 'phone', ...self::ADDRESS_FIELDS, 'is_default'])),
            'payment_methods' => $this->payments->all(),
        ];
    }

    /** @return array{0: ?array, 1: int} what to say about the code (null without one), and the discount */
    private function previewCoupon(User $user, ?string $code, int $subtotal): array
    {
        if (blank($code)) {
            return [null, 0];
        }
        try {
            $result = $this->coupons->evaluate($code, $subtotal, $user);

            return [['code' => $result['code'], 'valid' => true, 'message' => 'Đã áp dụng mã giảm giá.'], $result['discount']];
        } catch (CartException $e) {
            return [['code' => $code, 'valid' => false, 'message' => $e->getMessage()], 0];
        }
    }

    /** @return array{0: Order, 1: bool} the order, and whether this request created it */
    public function place(User $user, array $data, ?string $idempotencyKey): array
    {
        if (! $this->payments->accepts($data['payment_method'])) {
            throw new CartException('PAYMENT_UNAVAILABLE', 'Phương thức thanh toán này chưa sẵn sàng. Vui lòng chọn COD.');
        }

        [$order, $created] = DB::transaction(function () use ($user, $data, $idempotencyKey) {
            // Locking the cart row makes one customer's checkouts run one after another.
            $cart = Cart::where('user_id', $user->id)->lockForUpdate()->first();
            if ($existing = CheckoutAttempt::findOrder($user, $idempotencyKey)) {
                return [$existing, false];
            }

            // The customer may order part of the cart; the rest stays in it.
            $chosen = $data['variant_ids'] ?? null;
            $stock = $this->lockStock($cart, $chosen);
            $lines = $this->sellableLines($cart, $chosen, $stock);
            $subtotal = $lines->sum('line_total');
            $coupon = filled($data['coupon_code'] ?? null)
                ? $this->coupons->evaluate($data['coupon_code'], $subtotal, $user, lock: true)
                : null;
            $totals = $this->pricing->totals($subtotal, $coupon['discount'] ?? 0);
            $this->rejectStaleTotal($data['expected_total'] ?? null, $totals['total']);

            $order = $this->createOrder($user, $data, $totals, $coupon['code'] ?? null, $lines);
            foreach ($lines as $line) {
                $this->takeStock($stock[$line['variant_id']], $line['quantity'], $order, $user);
            }
            if ($coupon) {
                $this->coupons->consume($coupon['coupon']);
            }
            CheckoutAttempt::remember($user, $idempotencyKey, $order);
            $cart->items()->chosen($chosen)->delete();

            return [$order, true];
        }, 3);

        if ($created) {
            // A failing listener (e.g. mail server down) must not turn a saved order into an error.
            rescue(fn () => OrderPlaced::dispatch($order));
        }

        return [$order->load('items'), $created];
    }

    /**
     * Gives back what an order took: stock (according to the stock ledger) and its coupon use.
     * Safe to call again, even at the same moment: the order row is locked and only the first call finds anything to return.
     */
    public function release(Order $order, ?User $actor): void
    {
        DB::transaction(function () use ($order, $actor) {
            Order::whereKey($order->id)->lockForUpdate()->first();
            // Sales are negative and returns positive, so this is what the order still holds of each variant.
            $taken = StockTransaction::where('reference_id', $order->id)
                ->whereIn('reference_type', ['order', 'order_cancel'])
                ->groupBy('variant_id')
                ->selectRaw('variant_id, -sum(quantity) as quantity')
                ->pluck('quantity', 'variant_id')
                ->filter(fn ($quantity) => $quantity > 0);
            if ($taken->isEmpty()) {
                return;
            }

            $stock = Inventory::whereIn('variant_id', $taken->keys())->orderBy('id')->lockForUpdate()->get();
            foreach ($stock as $inventory) {
                $quantity = (int) $taken[$inventory->variant_id];
                $inventory->increment('quantity', $quantity);
                $this->record($inventory, 'return', $quantity, 'order_cancel', $order, $actor);
            }
            $this->coupons->release($order->coupon_code);
        }, 3);
    }

    /** Always locks in id order, so two carts sharing products cannot deadlock. */
    private function lockStock(?Cart $cart, ?array $chosen): Collection
    {
        $variantIds = $cart?->items()->chosen($chosen)->pluck('variant_id') ?? collect();
        if ($variantIds->isEmpty()) {
            throw new CartException('CART_EMPTY', $chosen === null ? 'Giỏ hàng trống.' : 'Sản phẩm bạn chọn không còn trong giỏ hàng.');
        }

        return Inventory::whereIn('variant_id', $variantIds)->orderBy('id')->lockForUpdate()->get()->keyBy('variant_id');
    }

    private function sellableLines(Cart $cart, ?array $chosen, Collection $stock): Collection
    {
        $lines = $this->carts->lines($cart, $chosen)->map(function ($item) use ($stock) {
            $item->variant->setRelation('inventory', $stock->get($item->variant_id));

            return $this->carts->describe($item);
        });
        $problems = $lines->whereNotNull('issue')->values();
        if ($problems->isNotEmpty()) {
            throw $this->cartChanged($problems);
        }

        return $lines;
    }

    /** Names the first line that cannot be sold any more; the details list all of them. */
    private function cartChanged(Collection $problems): CartException
    {
        $first = $problems->first();
        $reason = match ($first['issue']) {
            'out_of_stock' => 'vừa bán hết vì có khách đặt trước.',
            'insufficient_stock' => "chỉ còn {$first['max_quantity']} sản phẩm vì có khách đặt trước.",
            default => $first['issue_message'],
        };

        return new CartException(
            'CART_CHANGED',
            "{$first['variant']['product']['name']}: {$reason} Đơn chưa được tạo và bạn chưa bị trừ tiền.",
            409,
            $problems->map(fn ($line) => [
                'item_id' => $line['id'],
                'issue' => $line['issue'],
                'available' => $line['max_quantity'],
            ])->all(),
        );
    }

    public function newCode(): string
    {
        return 'ORD-'.now()->format('Ymd').'-'.Str::upper(Str::random(6));
    }

    /** expected_total is only compared, never charged: it tells us what the customer saw when confirming. */
    public function rejectStaleTotal(?int $expected, int $actual): void
    {
        if ($expected !== null && $expected !== $actual) {
            throw new CartException(
                'TOTAL_CHANGED',
                'Giá hoặc khuyến mãi vừa thay đổi. Vui lòng xem lại tổng tiền trước khi đặt.',
                409,
                ['expected_total' => $expected, 'total' => $actual],
            );
        }
    }

    private function createOrder(User $user, array $data, array $totals, ?string $couponCode, Collection $lines): Order
    {
        $address = $this->shippingAddress($user, $data);
        $order = Order::create([
            'code' => $this->newCode(),
            'user_id' => $user->id,
            'customer_name' => $address['receiver_name'],
            'customer_email' => $data['customer_email'] ?? $user->email,
            'customer_phone' => $address['phone'],
            'shipping_address' => $address,
            'note' => $data['note'] ?? null,
            'status' => 'pending',
            'payment_status' => $data['payment_method'] === 'cod' ? 'unpaid' : 'pending',
            'payment_method' => $data['payment_method'],
            'subtotal' => $totals['subtotal'],
            'discount_amount' => $totals['discount'],
            'shipping_fee' => $totals['shipping_fee'],
            'total' => $totals['total'],
            'coupon_code' => $couponCode,
            'source' => 'online',
            'placed_at' => now(),
        ]);
        $order->items()->createMany($lines->map(fn ($line) => [
            'product_id' => $line['variant']['product']['id'],
            'variant_id' => $line['variant_id'],
            'product_name' => $line['variant']['product']['name'],
            'variant_name' => $line['variant']['name'],
            'sku' => $line['variant']['sku'],
            'quantity' => $line['quantity'],
            'unit_price' => $line['unit_price'],
            'line_total' => $line['line_total'],
        ])->all());

        return $order;
    }

    /** A plain copy, so editing the address book later does not rewrite past orders. */
    private function shippingAddress(User $user, array $data): array
    {
        if (! empty($data['address_id'])) {
            $saved = $user->addresses()->find($data['address_id'])
                ?? throw new CartException('ADDRESS_NOT_FOUND', 'Địa chỉ giao hàng không hợp lệ.');

            return array_filter($saved->only(['receiver_name', 'phone', ...self::ADDRESS_FIELDS]), filled(...));
        }

        $address = [
            'receiver_name' => $data['customer_name'],
            'phone' => $data['customer_phone'],
            ...array_filter(Arr::only($data['shipping_address'], self::ADDRESS_FIELDS), filled(...)),
        ];
        if ($data['save_address'] ?? false) {
            $user->addresses()->firstOrCreate($address, ['is_default' => $user->addresses()->doesntExist()]);
        }

        return $address;
    }

    /** The inventory row must already be locked. */
    public function takeStock(Inventory $inventory, int $quantity, Order $order, User $user): void
    {
        $inventory->decrement('quantity', $quantity);
        $this->record($inventory, 'sale', -$quantity, 'order', $order, $user);
    }

    private function record(Inventory $inventory, string $type, int $quantity, string $reference, Order $order, ?User $actor): void
    {
        StockTransaction::create([
            'variant_id' => $inventory->variant_id,
            'inventory_id' => $inventory->id,
            'type' => $type,
            'quantity' => $quantity,
            'reference_type' => $reference,
            'reference_id' => $order->id,
            'performed_by' => $actor?->id,
            'created_at' => now(),
        ]);
    }
}
