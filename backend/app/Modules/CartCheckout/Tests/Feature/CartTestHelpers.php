<?php

namespace App\Modules\CartCheckout\Tests\Feature;

use App\Modules\Authentication\Models\User;
use App\Modules\Catalog\Models\ProductVariant;
use Illuminate\Testing\TestResponse;

/** Shared by the M04 feature tests. The using class seeds the database and sets $variant in setUp(). */
trait CartTestHelpers
{
    private ProductVariant $variant;

    /** Sends the next request as this account (real Bearer token) or as a guest. */
    private function as(?User $user, ?string $cartToken = null): static
    {
        $this->app['auth']->forgetGuards();
        $this->flushHeaders();
        if ($user) {
            $this->withToken($user->createToken('test')->plainTextToken);
        }

        return $cartToken ? $this->withHeader('X-Cart-Token', $cartToken) : $this;
    }

    private function variant(string $sku): ProductVariant
    {
        return ProductVariant::with(['product', 'inventory'])->where('sku', $sku)->firstOrFail();
    }

    private function customer(): User
    {
        $user = User::factory()->create(['status' => 'active']);
        $user->roles()->attach(User::where('username', 'customer')->first()->roles()->value('roles.id'));

        return $user;
    }

    private function customerWithCart(int $quantity = 1): User
    {
        $customer = $this->customer();
        $this->as($customer)->postJson('/api/v1/cart/items', ['variant_id' => $this->variant->id, 'quantity' => $quantity])->assertCreated();

        return $customer;
    }

    private function add(?string $token, int $quantity): TestResponse
    {
        return $this->as(null, $token)->postJson('/api/v1/cart/items', ['variant_id' => $this->variant->id, 'quantity' => $quantity]);
    }

    private function guestCart(int $quantity, ?string $token = null): string
    {
        return $this->add($token, $quantity)->assertCreated()->json('cart_token');
    }

    private function stock(): int
    {
        return $this->variant->inventory()->value('quantity');
    }

    private function form(array $override = []): array
    {
        return [
            'customer_name' => 'Nguyễn Thị Test', 'customer_phone' => '0901234567',
            'shipping_address' => ['line1' => '12 Lê Lợi', 'ward' => 'Bến Thành', 'city' => 'TP. Hồ Chí Minh'],
            'payment_method' => 'cod', ...$override,
        ];
    }
}
