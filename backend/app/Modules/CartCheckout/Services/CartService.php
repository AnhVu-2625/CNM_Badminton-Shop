<?php

namespace App\Modules\CartCheckout\Services;

use App\Modules\Authentication\Models\User;
use App\Modules\BadmintonUtilities\Services\Stringing;
use App\Modules\CartCheckout\Exceptions\CartException;
use App\Modules\CartCheckout\Models\Cart;
use App\Modules\CartCheckout\Models\CartItem;
use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Inventory\Models\Inventory;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpException;

class CartService
{
    public const MAX_PER_LINE = 99;

    public function __construct(private CartToken $tokens, private PricingService $pricing) {}

    public function forCustomer(User $user): ?Cart
    {
        return Cart::where('user_id', $user->id)->first();
    }

    public function forGuest(?string $token): ?Cart
    {
        return $token ? Cart::whereNull('user_id')->where('session_token', $token)->first() : null;
    }

    /** Keeps a token the shop issued (or one that already owns a cart); replaces anything else. */
    public function guestToken(?string $token): string
    {
        return $this->tokens->isGenuine($token) || $this->forGuest($token) ? $token : $this->tokens->issue();
    }

    public function open(?User $user, ?string $token): Cart
    {
        return $user
            ? Cart::createOrFirst(['user_id' => $user->id])
            : Cart::createOrFirst(['session_token' => $token]);
    }

    /** Moves the guest cart into the account. The guest cart is deleted, so repeating this changes nothing. */
    public function mergeGuestCart(User $user, ?string $token): int
    {
        if (! $this->forGuest($token)) {
            return 0;
        }

        return DB::transaction(function () use ($user, $token) {
            $guest = Cart::whereNull('user_id')->where('session_token', $token)->lockForUpdate()->first();
            if (! $guest) {
                return 0; // Another request merged it first.
            }
            $cart = Cart::whereKey($this->open($user, null)->id)->lockForUpdate()->first();
            $lines = $guest->items()->orderBy('id')->get();
            foreach ($lines as $line) {
                $item = $cart->items()->firstOrNew(['variant_id' => $line->variant_id, 'service_key' => $line->service_key ?? '']);
                // Over-stock quantities are kept and flagged in payload(), not silently cut.
                $item->fill([
                    'quantity' => min(self::MAX_PER_LINE, (int) $item->quantity + $line->quantity),
                    'unit_price' => $line->unit_price, 'stringing' => $line->stringing,
                ])->save();
            }
            $guest->delete();

            return $lines->count();
        }, 3);
    }

    public function add(Cart $cart, int $variantId, int $quantity, ?array $stringing = null): void
    {
        DB::transaction(function () use ($cart, $variantId, $quantity, $stringing) {
            Cart::whereKey($cart->id)->lockForUpdate()->first();
            $variant = ProductVariant::withTrashed()->find($variantId);
            if (! $variant || ! $this->isOnSale($variant)) {
                throw new CartException('VARIANT_UNAVAILABLE', 'Sản phẩm hoặc phiên bản này đã ngừng bán.');
            }
            $quote = Stringing::quote($variant, $stringing, $quantity);
            $key = $quote ? $quote['variant_id'].':'.number_format($quote['kg'], 1, '.', '') : '';
            $item = $cart->items()->firstOrNew(['variant_id' => $variantId, 'service_key' => $key]);
            $item->stringing = $quote;
            $this->setQuantity($item, (int) $item->quantity + $quantity, (int) $item->quantity);
        }, 3);
    }

    public function update(Cart $cart, int $itemId, int $quantity): void
    {
        $item = $cart->items()->whereKey($itemId)->first()
            ?? throw new CartException('ITEM_NOT_FOUND', 'Sản phẩm không còn trong giỏ hàng.', 404);
        $this->setQuantity($item, $quantity);
    }

    private function setQuantity(CartItem $item, int $quantity, int $alreadyInCart = 0): void
    {
        $variant = ProductVariant::with(['product', 'inventory'])->find($item->variant_id);
        if (! $variant || ! $this->isOnSale($variant)) {
            throw new CartException('VARIANT_UNAVAILABLE', 'Sản phẩm hoặc phiên bản này đã ngừng bán.');
        }
        $available = $this->available($variant->inventory);
        $limit = min($available, self::MAX_PER_LINE);
        if ($quantity > $limit) {
            throw new CartException('INSUFFICIENT_STOCK', match (true) {
                $available <= 0 => "{$variant->product->name} đã hết hàng.",
                $available > self::MAX_PER_LINE => 'Mỗi phiên bản được đặt tối đa '.self::MAX_PER_LINE.' sản phẩm.',
                $alreadyInCart > 0 => "Chỉ còn {$available} sản phẩm, giỏ của bạn đã có {$alreadyInCart}.",
                default => "Chỉ còn {$available} sản phẩm trong kho.",
            }, details: ['variant_id' => $variant->id, 'available' => $available]);
        }
        $quote = Stringing::quote($variant, $item->stringing, $quantity);
        $item->fill(['quantity' => $quantity, 'unit_price' => (float) $variant->price + ($quote['extra'] ?? 0), 'stringing' => $quote])->save();
    }

    /**
     * Cart lines re-priced and re-checked against the catalog and stock as they are now.
     *
     * @param  ?list<int>  $variantIds  only these variants; null for the whole cart
     */
    public function lines(?Cart $cart, ?array $variantIds = null): Collection
    {
        return $cart
            ? $cart->items()->chosen($variantIds)->orderBy('id')->with([
                'variant.inventory',
                'variant.product' => fn ($query) => $query->withTrashed()
                    ->with(['category:id,name,slug', 'brand:id,name,slug', 'images']),
            ])->get()
            : new Collection;
    }

    public function describe(CartItem $item): array
    {
        $variant = $item->variant;
        $product = $variant->product;
        $price = $this->pricing->vnd($variant->price);
        $stringing = null;
        $serviceIssue = null;
        if ($item->stringing) {
            try {
                $stringing = Stringing::quote($variant, $item->stringing, $item->quantity);
                $price += $this->pricing->vnd($stringing['extra']);
            } catch (HttpException|ValidationException $e) {
                $serviceIssue = $e->getMessage();
            }
        }
        $oldPrice = $this->pricing->vnd($item->unit_price);
        $available = $this->available($variant->inventory);
        [$issue, $message] = match (true) {
            $serviceIssue !== null => ['unavailable', $serviceIssue],
            ! $this->isOnSale($variant) => ['unavailable', 'Sản phẩm đã ngừng bán.'],
            $available <= 0 => ['out_of_stock', 'Sản phẩm đã hết hàng.'],
            $item->quantity > $available => ['insufficient_stock', "Chỉ còn {$available} sản phẩm trong kho."],
            default => [null, null],
        };

        return [
            'id' => $item->id,
            'variant_id' => $item->variant_id,
            'stringing' => $stringing,
            'quantity' => $item->quantity,
            'unit_price' => $price,
            'line_total' => $price * $item->quantity,
            'previous_price' => $oldPrice === $price ? null : $oldPrice,
            'max_quantity' => max(0, min($available, self::MAX_PER_LINE)),
            'issue' => $issue,
            'issue_message' => $message,
            'variant' => [
                ...$variant->only(['id', 'name', 'sku', 'color', 'size']),
                'price' => $price,
                'compare_at_price' => $variant->compare_at_price ? $this->pricing->vnd($variant->compare_at_price) : null,
                'inventory' => ['quantity' => max(0, $available), 'min_stock' => $variant->inventory?->min_stock ?? 0],
                'product' => [
                    ...$product->only(['id', 'name', 'slug', 'sku', 'thumbnail', 'specs', 'category', 'brand', 'images']),
                    'base_price' => $this->pricing->vnd($product->base_price),
                    'variants' => [],
                ],
            ],
        ];
    }

    public function payload(?Cart $cart, ?callable $discount = null, ?array $variantIds = null): array
    {
        $items = $this->lines($cart, $variantIds)->map(fn (CartItem $item) => $this->describe($item));
        $subtotal = (int) $items->whereNotIn('issue', ['unavailable', 'out_of_stock'])->sum('line_total');

        return [
            'id' => $cart?->id,
            'items' => $items->values()->all(),
            'summary' => [
                ...$this->pricing->totals($subtotal, $discount ? $discount($subtotal) : 0),
                'item_count' => (int) $items->sum('quantity'),
                'has_issues' => $items->contains(fn ($item) => $item['issue'] !== null),
            ],
        ];
    }

    public function isOnSale(ProductVariant $variant): bool
    {
        return $variant->is_active && ! $variant->trashed()
            && $variant->product && ! $variant->product->trashed() && $variant->product->status === 'active';
    }

    public function available(?Inventory $inventory): int
    {
        return ($inventory?->quantity ?? 0) - ($inventory?->reserved_quantity ?? 0);
    }
}
