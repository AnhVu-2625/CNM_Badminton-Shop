<?php

namespace App\Modules\CartCheckout\Models;

use App\Modules\Authentication\Models\User;
use App\Modules\Orders\Models\Order;
use Illuminate\Database\Eloquent\Model;

class CheckoutAttempt extends Model
{
    protected $fillable = ['user_id', 'idempotency_key', 'order_id'];

    /** The order this person already created with the same key, if any. */
    public static function findOrder(User $user, ?string $key): ?Order
    {
        return $key ? self::where('user_id', $user->id)->where('idempotency_key', $key)->first()?->order : null;
    }

    public static function remember(User $user, ?string $key, Order $order): void
    {
        if ($key) {
            self::create(['user_id' => $user->id, 'idempotency_key' => $key, 'order_id' => $order->id]);
        }
    }

    public function order()
    {
        return $this->belongsTo(Order::class);
    }
}
