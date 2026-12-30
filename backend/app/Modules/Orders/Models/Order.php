<?php

namespace App\Modules\Orders\Models;

use App\Modules\Authentication\Models\User;
use App\Modules\BadmintonUtilities\Models\StringReminder;
use App\Modules\Orders\Exceptions\OrderException;
use App\Modules\Payments\Models\Payment;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Carbon;

class Order extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'code',
        'user_id',
        'customer_name',
        'customer_email',
        'customer_phone',
        'shipping_address',
        'billing_address',
        'status',
        'payment_status',
        'payment_method',
        'subtotal',
        'discount_amount',
        'shipping_fee',
        'total',
        'coupon_code',
        'note',
        'source',
        'placed_at',
        'confirmed_at',
        'cancelled_at',
        'completed_at',
        'assigned_to',
        'cancel_requested_at',
        'cancel_reason',
    ];

    protected $casts = [
        'shipping_address' => 'array',
        'billing_address' => 'array',
        'subtotal' => 'decimal:2',
        'discount_amount' => 'decimal:2',
        'shipping_fee' => 'decimal:2',
        'total' => 'decimal:2',
        'placed_at' => 'datetime',
        'confirmed_at' => 'datetime',
        'cancelled_at' => 'datetime',
        'completed_at' => 'datetime',
        'cancel_requested_at' => 'datetime',
    ];

    /** Methods where the money has to arrive before the shop starts working on the order. */
    public const PREPAID = ['stripe', 'bank_transfer'];

    /** How long an unpaid bank transfer keeps its stock. */
    public const TRANSFER_HOURS = 24;

    private const AMOUNTS = ['subtotal', 'discount_amount', 'shipping_fee', 'total'];

    protected static function booted(): void
    {
        // Specification, Module 6: the amount must not change once money has been collected.
        static::updating(function (Order $order) {
            if (in_array($order->getOriginal('payment_status'), ['paid', 'refunded', 'partial_refund']) && $order->isDirty(self::AMOUNTS)) {
                throw new OrderException('AMOUNT_LOCKED', 'Không thể sửa tiền của đơn đã thanh toán.');
            }
        });
    }

    public function items()
    {
        return $this->hasMany(OrderItem::class);
    }

    public function payments()
    {
        return $this->hasMany(Payment::class);
    }

    public function shipment()
    {
        return $this->hasOne(Shipment::class);
    }

    public function histories()
    {
        return $this->hasMany(OrderHistory::class)->orderBy('id');
    }

    public function failedDeliveries()
    {
        return $this->hasMany(OrderHistory::class)->where('action', 'delivery_failed');
    }

    public function assignee()
    {
        return $this->belongsTo(User::class, 'assigned_to')->withTrashed();
    }

    public function isAwaitingPayment(): bool
    {
        return $this->status === 'pending' && in_array($this->payment_method, self::PREPAID) && $this->payment_status !== 'paid';
    }

    /** When an unpaid bank transfer gives its stock back; null for every other order. */
    public function paymentDeadline(): ?Carbon
    {
        $isUnpaidTransfer = $this->payment_method === 'bank_transfer'
            && $this->payment_status === 'pending'
            && $this->status === 'pending';
        if (! $isUnpaidTransfer) {
            return null;
        }

        return ($this->placed_at ?? $this->created_at)->copy()->addHours(self::TRANSFER_HOURS);
    }

    public function stringReminder()
    {
        return $this->hasOne(StringReminder::class);
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }
}
