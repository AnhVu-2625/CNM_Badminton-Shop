<?php

namespace App\Modules\CartCheckout\Events;

use App\Modules\Orders\Models\Order;
use Illuminate\Foundation\Events\Dispatchable;

/** Fired once per new order, after the transaction has committed. M11 can listen to send the confirmation email. */
class OrderPlaced
{
    use Dispatchable;

    public function __construct(public readonly Order $order) {}
}
