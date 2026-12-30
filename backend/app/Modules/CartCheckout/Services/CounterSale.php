<?php

namespace App\Modules\CartCheckout\Services;

use App\Modules\Authentication\Models\User;
use App\Modules\CartCheckout\Events\OrderPlaced;
use App\Modules\CartCheckout\Exceptions\CartException;
use App\Modules\CartCheckout\Models\CheckoutAttempt;
use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Inventory\Models\Inventory;
use App\Modules\Orders\Models\Order;
use App\Modules\Orders\Services\OrderAccess;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/** A sale at the shop counter: the customer pays and leaves with the goods, so the order is finished as soon as it exists. */
class CounterSale
{
    public const PERMISSION = 'use_pos';

    public const WALK_IN = 'Khách lẻ';

    private const RESULTS = 24;

    public function __construct(
        private CartService $carts,
        private PricingService $pricing,
        private CheckoutService $checkout,
        private OrderAccess $access,
    ) {}

    public function allows(User $user): bool
    {
        if ($user->hasRole('ADMIN')) {
            return true;
        }

        return $user->hasRole('EMPLOYEE')
            && $user->roles()->whereHas('permissions', fn ($query) => $query->where('name', self::PERMISSION))->exists();
    }

    public function authorize(User $user): void
    {
        $this->access->requireActive($user);
        if (! $this->allows($user)) {
            throw new CartException('PERMISSION_DENIED', 'Bạn chưa được cấp quyền bán tại quầy.', 403);
        }
    }

    /** Variants on sale whose product name, variant name or SKU contains every word of the search. */
    public function products(?string $search): Collection
    {
        $words = preg_split('/\s+/u', mb_strtolower(trim((string) $search)), -1, PREG_SPLIT_NO_EMPTY);
        $variants = ProductVariant::query()->select('product_variants.*')
            ->join('products', 'products.id', '=', 'product_variants.product_id')
            ->leftJoin('inventories', 'inventories.variant_id', '=', 'product_variants.id')
            ->whereNull('products.deleted_at')
            ->where('products.status', 'active')
            ->where('product_variants.is_active', true)
            ->with(['inventory', 'product.category:id,slug']);
        foreach ($words as $word) {
            $term = '%'.addcslashes($word, '%_\\').'%';
            $variants->where(function ($query) use ($term) {
                foreach (['products.name', 'product_variants.name', 'product_variants.sku'] as $column) {
                    $query->orWhereRaw("lower($column) like ? escape '\\'", [$term]);
                }
            });
        }

        // Sold out variants cannot be picked, so they come last.
        return $variants
            ->orderByRaw('case when inventories.quantity > inventories.reserved_quantity then 0 else 1 end')
            ->orderBy('products.name')->orderBy('product_variants.id')->limit(self::RESULTS)->get()
            ->map(fn (ProductVariant $variant) => [
                'variant_id' => $variant->id,
                'sku' => $variant->sku,
                'name' => $variant->product->name,
                'variant' => $variant->name,
                'thumbnail' => $variant->product->thumbnail,
                'category' => $variant->product->category?->slug,
                'price' => $this->pricing->vnd($variant->price),
                'available' => max(0, $this->carts->available($variant->inventory)),
            ]);
    }

    /** @return array{0: Order, 1: bool} the order, and whether this request created it */
    public function place(User $staff, array $data, ?string $idempotencyKey): array
    {
        [$order, $created] = DB::transaction(function () use ($staff, $data, $idempotencyKey) {
            // Makes one person's sales run one after another, so a double click finds the first sale below.
            User::whereKey($staff->id)->lockForUpdate()->first();
            if ($existing = CheckoutAttempt::findOrder($staff, $idempotencyKey)) {
                return [$existing, false];
            }

            /** @var Collection<int, int> $wanted quantity by variant id */
            $wanted = collect($data['items'])
                ->mapWithKeys(fn ($item) => [(int) $item['variant_id'] => (int) $item['quantity']]);
            // Same locking order as an online checkout, so the two cannot deadlock.
            $stock = Inventory::whereIn('variant_id', $wanted->keys())->orderBy('id')->lockForUpdate()->get()->keyBy('variant_id');
            $lines = $this->lines($wanted, $stock);
            $totals = $this->pricing->counterTotals($lines->sum('line_total'));
            $this->checkout->rejectStaleTotal($data['expected_total'] ?? null, $totals['total']);

            $order = $this->createOrder($staff, $data, $totals, $lines);
            foreach ($wanted as $variantId => $quantity) {
                $this->checkout->takeStock($stock[$variantId], $quantity, $order, $staff);
            }
            CheckoutAttempt::remember($staff, $idempotencyKey, $order);

            return [$order, true];
        }, 3);

        if ($created) {
            rescue(fn () => OrderPlaced::dispatch($order));
        }

        return [$order->load('items'), $created];
    }

    /**
     * Checks every wanted product and turns it into an order line.
     *
     * @param  Collection<int, int>  $wanted  quantity by variant id
     * @param  Collection<int, Inventory>  $stock  locked rows by variant id
     */
    private function lines(Collection $wanted, Collection $stock): Collection
    {
        $variants = ProductVariant::with('product')->findMany($wanted->keys())->keyBy('id');

        return $wanted->map(function (int $quantity, int $id) use ($variants, $stock) {
            $variant = $variants->get($id);
            if (! $variant || ! $this->carts->isOnSale($variant)) {
                $name = $variant?->product?->name ?? 'Sản phẩm';
                throw new CartException('VARIANT_UNAVAILABLE', "{$name} đã ngừng bán.", 409, ['variant_id' => $id, 'available' => 0]);
            }
            $available = max(0, $this->carts->available($stock->get($id)));
            if ($quantity > $available) {
                throw new CartException(
                    'INSUFFICIENT_STOCK',
                    $available ? "{$variant->product->name} chỉ còn {$available} sản phẩm." : "{$variant->product->name} vừa hết hàng.",
                    409,
                    ['variant_id' => $id, 'available' => $available],
                );
            }
            $price = $this->pricing->vnd($variant->price);

            return [
                'product_id' => $variant->product_id,
                'variant_id' => $id,
                'product_name' => $variant->product->name,
                'variant_name' => $variant->name,
                'sku' => $variant->sku,
                'quantity' => $quantity,
                'unit_price' => $price,
                'line_total' => $price * $quantity,
            ];
        })->values();
    }

    private function createOrder(User $staff, array $data, array $totals, Collection $lines): Order
    {
        $now = now();
        $order = Order::create([
            'code' => $this->checkout->newCode(),
            'customer_name' => $data['customer_name'] ?? self::WALK_IN,
            'customer_phone' => $data['customer_phone'] ?? '',
            'shipping_address' => ['line1' => 'Mua tại quầy'],
            'note' => $data['note'] ?? null,
            'status' => 'completed',
            'payment_status' => 'paid',
            'payment_method' => $data['payment_method'],
            'subtotal' => $totals['subtotal'],
            'discount_amount' => $totals['discount'],
            'shipping_fee' => $totals['shipping_fee'],
            'total' => $totals['total'],
            'source' => 'pos',
            // Employees only see their own and unassigned orders, so the seller keeps access to the sale.
            'assigned_to' => $staff->hasRole('ADMIN') ? null : $staff->id,
            'placed_at' => $now,
            'confirmed_at' => $now,
            'completed_at' => $now,
        ]);
        $order->items()->createMany($lines->all());
        $order->payments()->create([
            'provider' => $data['payment_method'],
            'amount' => $order->total,
            'status' => 'paid',
            'paid_at' => $now,
        ]);
        $order->histories()->create(['actor_id' => $staff->id, 'action' => 'sold_at_counter', 'to_status' => 'completed']);

        return $order;
    }
}
