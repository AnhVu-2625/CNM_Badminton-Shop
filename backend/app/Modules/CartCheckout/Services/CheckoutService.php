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
use App\Modules\Inventory\Services\InventoryService;
use App\Modules\Orders\Models\Order;
use App\Modules\Promotions\Models\CouponUsage;
use App\Modules\Promotions\Services\CouponCalculator;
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
    public function preview(User $user, ?string $couponCode): array
    {
        $coupon = null;
        $cart = $this->carts->payload($this->carts->forCustomer($user), function (int $subtotal) use ($user, $couponCode, &$coupon) {
            if (blank($couponCode)) {
                return 0;
            }
            try {
                $result = $this->coupons->evaluate($couponCode, $subtotal, $user, items: $this->carts->payload($this->carts->forCustomer($user))['items']);
                $coupon = ['code' => $result['code'], 'valid' => true, 'message' => 'Đã áp dụng mã giảm giá.'];

                return $result['discount'];
            } catch (CartException $e) {
                $coupon = ['code' => $couponCode, 'valid' => false, 'message' => $e->getMessage()];

                return 0;
            }
        });

        return [
            'cart' => $cart,
            'coupon' => $coupon,
            'contact' => $user->only(['name', 'email', 'phone']),
            'addresses' => $user->addresses()->orderByDesc('is_default')->orderByDesc('id')->get()
                ->map(fn (CustomerAddress $a) => $a->only(['id', 'receiver_name', 'phone', ...self::ADDRESS_FIELDS, 'is_default'])),
            'payment_methods' => $this->payments->all(),
        ];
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
            if ($idempotencyKey && $done = CheckoutAttempt::where('user_id', $user->id)->where('idempotency_key', $idempotencyKey)->first()) {
                return [$done->order, false];
            }

            $stock = $this->lockStock($cart);
            $lines = $this->sellableLines($cart, $stock);
            $subtotal = $lines->sum('line_total');
            $coupon = filled($data['coupon_code'] ?? null)
                ? $this->coupons->evaluate($data['coupon_code'], $subtotal, $user, lock: true, items: $lines->all()) : null;
            $totals = $this->pricing->totals($subtotal, $coupon['discount'] ?? 0);
            $this->rejectStaleTotal($data['expected_total'] ?? null, $totals['total']);

            $order = $this->createOrder($user, $data, $totals, $coupon['code'] ?? null, $lines);
            $inventory = app(InventoryService::class);
            if ($order->payment_method === 'stripe') {
                $inventory->reserveForOrder($order, $user->id);
            } else {
                $inventory->deductForOrder($order, $user->id);
            }
            if ($coupon) {
                app(CouponCalculator::class)
                    ->reserveForOrder($coupon['code'], $order, $subtotal, $user->id, $lines->all());
            }
            if ($idempotencyKey) {
                CheckoutAttempt::create(['user_id' => $user->id, 'idempotency_key' => $idempotencyKey, 'order_id' => $order->id]);
            }
            $cart->items()->delete();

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
            $released = app(InventoryService::class)->releaseForOrder($order, $actor?->id);
            $calculator = app(CouponCalculator::class);
            $hasUsage = CouponUsage::where('order_id', $order->id)->exists();
            if ($hasUsage) {
                $calculator->releaseForOrder($order);
            } elseif ($released) {
                $this->coupons->release($order->coupon_code); // Legacy orders predate coupon_usages.
            }
        }, 3);
    }

    /** Always locks in id order, so two carts sharing products cannot deadlock. */
    private function lockStock(?Cart $cart): Collection
    {
        $items = $cart?->items()->get() ?? collect();
        $variantIds = $items->pluck('variant_id')->merge($items->pluck('stringing.variant_id')->filter())->unique();
        if ($variantIds->isEmpty()) {
            throw new CartException('CART_EMPTY', 'Giỏ hàng trống.');
        }

        return Inventory::whereIn('variant_id', $variantIds)->orderBy('id')->lockForUpdate()->get()->keyBy('variant_id');
    }

    private function sellableLines(Cart $cart, Collection $stock): Collection
    {
        $lines = $this->carts->lines($cart)->map(function ($item) use ($stock) {
            $item->variant->setRelation('inventory', $stock->get($item->variant_id));

            return $this->carts->describe($item);
        });
        $problems = $lines->whereNotNull('issue');
        if ($problems->isNotEmpty()) {
            $first = $problems->first();
            throw new CartException(
                'CART_CHANGED',
                "{$first['variant']['product']['name']}: ".match ($first['issue']) {
                    'out_of_stock' => 'vừa bán hết vì có khách đặt trước.',
                    'insufficient_stock' => "chỉ còn {$first['max_quantity']} sản phẩm vì có khách đặt trước.",
                    default => $first['issue_message'],
                }.' Đơn chưa được tạo và bạn chưa bị trừ tiền.',
                409,
                $problems->map(fn ($line) => [
                    'item_id' => $line['id'], 'issue' => $line['issue'], 'available' => $line['max_quantity'],
                ])->values()->all(),
            );
        }

        return $lines;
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
            'payment_status' => $data['payment_method'] !== 'cod' ? 'pending' : 'unpaid',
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
            'stringing' => $line['stringing'] ?? null,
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
            ...array_filter(array_intersect_key($data['shipping_address'], array_flip(self::ADDRESS_FIELDS)), filled(...)),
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
            'variant_id' => $inventory->variant_id, 'inventory_id' => $inventory->id, 'type' => $type, 'quantity' => $quantity,
            'reference_type' => $reference, 'reference_id' => $order->id, 'performed_by' => $actor?->id, 'created_at' => now(),
        ]);
    }
}
