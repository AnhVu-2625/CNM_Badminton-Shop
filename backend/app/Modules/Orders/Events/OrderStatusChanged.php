<?php

namespace App\Modules\Orders\Events;

use App\Modules\Orders\Models\Order;
use Illuminate\Foundation\Events\Dispatchable;

/** Fired after the change has been committed. M11 sends the update email, M05 refunds paid orders that were cancelled. */
class OrderStatusChanged
{
    use Dispatchable;

    public function __construct(public readonly Order $order, public readonly string $from, public readonly string $to) {}
}
