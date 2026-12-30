<?php

namespace App\Modules\Orders\Services;

use App\Modules\Authentication\Models\User;
use App\Modules\CartCheckout\Services\CheckoutService;
use App\Modules\Orders\Events\OrderStatusChanged;
use App\Modules\Orders\Exceptions\OrderException;
use App\Modules\Orders\Models\Order;
use App\Modules\Reports\Services\ReportPeriod;
use Closure;
use Illuminate\Support\Facades\DB;

/**
 * The only place that changes an order after checkout. Every change re-reads the order under a row lock,
 * so a customer cancelling and an employee confirming at the same moment cannot both succeed.
 */
class OrderWorkflow
{
    public const LABELS = [
        'pending' => 'Chờ xác nhận',
        'confirmed' => 'Đã xác nhận',
        'processing' => 'Đang chuẩn bị',
        'shipping' => 'Đang giao',
        'completed' => 'Hoàn thành',
        'cancelled' => 'Đã hủy',
        'returned' => 'Đã trả hàng',
    ];

    /** "processing" only exists on orders created before this workflow; nothing moves into it. */
    private const NEXT = [
        'pending' => ['confirmed', 'cancelled'],
        'confirmed' => ['shipping', 'cancelled'],
        'processing' => ['shipping', 'cancelled'],
        'shipping' => ['completed', 'cancelled'],
    ];

    public function __construct(private OrderAccess $access, private CheckoutService $checkout, private LateOrders $late) {}

    /** @return list<string> statuses this person may move the order to right now */
    public function nextFor(Order $order, User $staff): array
    {
        if ($order->cancel_requested_at) {
            return []; // The customer's request must be answered first.
        }

        return array_values(array_filter(self::NEXT[$order->status] ?? [], fn ($next) => match (true) {
            $next === 'cancelled' && $order->items->contains(fn ($item) => $item->stringing !== null) && ($order->status !== 'pending' || $order->confirmed_at) => false,
            $next === 'confirmed' => ! $order->isAwaitingPayment(),
            // The parcel is already out: a failed delivery is a special case for the admin.
            $next === 'cancelled' && $order->status === 'shipping' => $staff->hasRole('ADMIN'),
            default => true,
        }));
    }

    /** What the customer can do: cancel at once, ask for it, already asked, or nothing. */
    public function customerCancel(Order $order): ?string
    {
        return match (true) {
            $order->items->contains(fn ($item) => $item->stringing !== null) && ($order->status !== 'pending' || $order->confirmed_at) => null,
            $order->cancel_requested_at !== null => 'requested',
            $order->status === 'pending' && $order->payment_status !== 'paid' => 'now',
            in_array($order->status, ['pending', 'confirmed', 'processing']) => 'request',
            default => null,
        };
    }

    public function move(int $id, User $staff, string $to, array $data = []): Order
    {
        return $this->change($id, function (Order $order) use ($staff, $to, $data) {
            $this->access->requireOrder($staff, $order);
            $this->requireNext($order, $staff, $to);
            $this->takeOver($order, $staff);
            $note = $data['note'] ?? null;
            if ($to === 'cancelled') {
                $this->cancel($order, $staff, reason: $note, note: $note);

                return;
            }

            $from = $order->status;
            match ($to) {
                'confirmed' => $order->confirmed_at = now(),
                'shipping' => $this->startShipment($order, $data),
                'completed' => $this->complete($order),
            };
            $order->status = $to;
            $order->save();
            $this->log($order, $staff, $to, $from, $to, $note);
        });
    }

    /** The courier could not hand the parcel over. It stays on its way until it is delivered or the admin cancels it. */
    public function reportFailedDelivery(int $id, User $staff, string $reason, ?int $seenFailures = null): Order
    {
        return $this->change($id, function (Order $order) use ($staff, $reason, $seenFailures) {
            $this->access->requireOrder($staff, $order);
            if ($order->status !== 'shipping') {
                throw new OrderException('NOT_SHIPPING', "Đơn đang ở trạng thái {$this->label($order)}, không có lượt giao nào.");
            }
            if ($seenFailures !== null && $seenFailures !== $this->late->failures($order)) {
                throw new OrderException('ALREADY_REPORTED', 'Lượt giao này vừa được ghi nhận. Hãy xem lại lịch sử đơn.');
            }
            if (! $this->canReportFailedDelivery($order)) {
                throw new OrderException('DELIVERY_LIMIT', 'Đơn đã giao đủ '.LateOrders::MAX_DELIVERIES.' lần. Hãy liên hệ khách hoặc nhờ Admin hủy đơn.');
            }
            $this->takeOver($order, $staff);
            $order->save();
            $this->log($order, $staff, 'delivery_failed', note: $reason);
        });
    }

    public function canReportFailedDelivery(Order $order): bool
    {
        return $order->status === 'shipping' && $this->late->failures($order) < LateOrders::MAX_DELIVERIES;
    }

    public function cancelByCustomer(int $id, User $customer, ?string $reason): Order
    {
        return $this->change($id, function (Order $order) use ($customer, $reason) {
            switch ($this->customerCancel($order)) {
                case 'now':
                    $this->cancel($order, $customer, reason: $reason, note: $reason);
                    break;
                case 'request':
                    if (blank($reason)) {
                        throw new OrderException('REASON_REQUIRED', 'Vui lòng cho shop biết lý do hủy.', 422);
                    }
                    $order->update(['cancel_requested_at' => now(), 'cancel_reason' => $reason]);
                    $this->log($order, $customer, 'cancel_requested', note: $reason);
                    break;
                case 'requested':
                    throw new OrderException('ALREADY_REQUESTED', 'Bạn đã gửi yêu cầu hủy, shop đang xử lý.');
                default:
                    throw new OrderException('CANNOT_CANCEL', "Đơn đang ở trạng thái {$this->label($order)}, không thể hủy.", 422);
            }
        }, fn ($query) => $query->where('user_id', $customer->id));
    }

    public function answerCancelRequest(int $id, User $staff, bool $approve, ?string $note): Order
    {
        return $this->change($id, function (Order $order) use ($staff, $approve, $note) {
            $this->access->requireOrder($staff, $order);
            if (! $order->cancel_requested_at) {
                throw new OrderException('NO_REQUEST', 'Đơn này không còn yêu cầu hủy nào đang chờ.');
            }
            $this->takeOver($order, $staff);
            if (! $approve) {
                $order->fill(['cancel_requested_at' => null, 'cancel_reason' => null])->save();
                $this->log($order, $staff, 'cancel_rejected', note: $note);

                return;
            }
            $this->cancel($order, $staff, reason: $order->cancel_reason, note: $note);
        });
    }

    /** Staff saw the bank transfer arrive. Late money for a cancelled order is recorded too, so it shows up as a refund to make. */
    public function confirmTransfer(int $id, User $staff, ?string $note): Order
    {
        return $this->change($id, function (Order $order) use ($staff, $note) {
            $this->access->requireOrder($staff, $order);
            if (! $this->awaitsTransfer($order)) {
                throw new OrderException('NO_TRANSFER_DUE', 'Đơn này không có khoản chuyển khoản nào đang chờ xác nhận.');
            }
            $this->takeOver($order, $staff);
            $order->payment_status = 'paid';
            $order->save();
            $order->payments()->create([
                'provider' => 'bank_transfer',
                'amount' => $order->total,
                'status' => 'paid',
                'paid_at' => now(),
            ]);
            $this->log($order, $staff, 'payment_received', note: $note);
        });
    }

    public function awaitsTransfer(Order $order): bool
    {
        return $order->payment_method === 'bank_transfer' && $order->payment_status === 'pending'
            && in_array($order->status, ['pending', 'cancelled']);
    }

    /** The admin sent the money of a cancelled order back from the shop's bank account. */
    public function refundTransfer(int $id, User $admin, ?string $note): Order
    {
        return $this->change($id, function (Order $order) use ($admin, $note) {
            if (! $this->canRefundTransfer($order)) {
                throw new OrderException('NO_REFUND_DUE', 'Đơn này không có khoản chuyển khoản nào cần hoàn.');
            }
            $order->update(['payment_status' => 'refunded']);
            $order->payments()->where('provider', 'bank_transfer')->where('status', 'paid')->update(['status' => 'refunded']);
            $this->log($order, $admin, 'refunded', note: $note);
        });
    }

    public function canRefundTransfer(Order $order): bool
    {
        return $order->payment_method === 'bank_transfer' && $order->status === 'cancelled' && $order->payment_status === 'paid';
    }

    /**
     * A counter sale rung up by mistake: the goods go back on the shelf and the money back to the customer.
     * Only on the day of the sale, because later the day's takings have been closed.
     */
    public function voidCounterSale(int $id, User $admin, string $reason): Order
    {
        return $this->change($id, function (Order $order) use ($admin, $reason) {
            if (! $this->canVoidCounterSale($order)) {
                throw new OrderException('CANNOT_VOID', 'Chỉ hủy được đơn bán tại quầy trong ngày và chưa bị hủy.');
            }
            $order->payment_status = 'refunded';
            $this->cancel($order, $admin, reason: $reason, note: $reason);
            $order->payments()->where('status', 'paid')->update(['status' => 'refunded']);
        });
    }

    public function canVoidCounterSale(Order $order): bool
    {
        return $order->source === 'pos' && $order->status === 'completed'
            && $order->completed_at >= ReportPeriod::today()->bounds()[0];
    }

    /** The payment deadline passed. Checked again under the lock: staff may have just confirmed the money. */
    public function expire(int $id): Order
    {
        return $this->change($id, function (Order $order) {
            if (! $order->isAwaitingPayment()) {
                return;
            }
            $reason = 'Quá hạn thanh toán chuyển khoản.';
            $this->cancel($order, null, reason: $reason, note: $reason);
        });
    }

    /** Admins give an order to anyone eligible; employees can only pick up an unassigned one for themselves. */
    public function assign(int $id, User $actor, ?int $staffId): Order
    {
        return $this->change($id, function (Order $order) use ($actor, $staffId) {
            $this->access->requireOrder($actor, $order);
            if (! $actor->hasRole('ADMIN') && ($staffId !== $actor->id || $order->assigned_to !== null)) {
                throw new OrderException('ADMIN_ONLY', 'Chỉ Admin được phân công lại đơn hàng.', 403);
            }
            if (! isset(self::NEXT[$order->status])) {
                throw new OrderException('ORDER_CLOSED', 'Đơn đã kết thúc, không cần phân công.');
            }
            $staff = $staffId ? $this->access->staff()->find($staffId) : null;
            if ($staffId && ! $staff) {
                throw new OrderException('NOT_ELIGIBLE', 'Người này không phải nhân viên có quyền xử lý đơn.', 422);
            }
            if ($order->assigned_to !== $staff?->id) {
                $order->update(['assigned_to' => $staff?->id]);
                $this->log($order, $actor, 'assigned', note: $staff ? "Giao cho {$staff->name}" : 'Bỏ phân công');
            }
        });
    }

    public function label(Order $order): string
    {
        return self::LABELS[$order->status];
    }

    private function change(int $id, Closure $apply, ?Closure $scope = null): Order
    {
        [$order, $from] = DB::transaction(function () use ($id, $apply, $scope) {
            $order = Order::query()->when($scope, $scope)->lockForUpdate()->find($id)
                ?? throw new OrderException('ORDER_NOT_FOUND', 'Không tìm thấy đơn hàng.', 404);
            $from = $order->status;
            $apply($order);

            return [$order, $from];
        }, 3);

        if ($order->status !== $from) {
            // A failing listener (e.g. mail server down) must not undo or hide a saved change.
            rescue(fn () => OrderStatusChanged::dispatch($order, $from, $order->status));
        }

        return $order;
    }

    private function requireNext(Order $order, User $staff, string $to): void
    {
        if (in_array($to, $this->nextFor($order, $staff))) {
            return;
        }
        throw new OrderException('INVALID_TRANSITION', match (true) {
            $order->status === $to => "Đơn đã ở trạng thái {$this->label($order)}.",
            $order->cancel_requested_at !== null => 'Khách đang yêu cầu hủy đơn. Hãy trả lời yêu cầu trước.',
            $to === 'confirmed' && $order->isAwaitingPayment() => 'Đơn chưa thanh toán xong, chưa thể xác nhận.',
            $to === 'cancelled' && $order->status === 'shipping' => 'Đơn đang giao, chỉ Admin được hủy.',
            default => "Không thể chuyển đơn từ {$this->label($order)} sang ".self::LABELS[$to].'.',
        });
    }

    /** Whoever processes an unassigned order becomes responsible for it. Admins stay out: they oversee every order. */
    private function takeOver(Order $order, User $staff): void
    {
        if ($order->assigned_to === null && ! $staff->hasRole('ADMIN')) {
            $order->assigned_to = $staff->id;
        }
    }

    /**
     * Closes the order and gives its stock and coupon back.
     *
     * @param  ?string  $reason  why, kept on the order
     * @param  ?string  $note  what the history entry says
     */
    private function cancel(Order $order, ?User $actor, ?string $reason, ?string $note): void
    {
        $from = $order->status;
        if ($order->items->contains(fn ($item) => $item->stringing !== null) && ($order->status !== 'pending' || $order->confirmed_at)) {
            throw new OrderException('STRINGING_CONFIRMED', 'Đơn căng cước chỉ được hủy trước xác nhận.');
        }
        $this->checkout->release($order, $actor);
        $order->fill([
            'status' => 'cancelled',
            'cancelled_at' => now(),
            'cancel_requested_at' => null,
            'cancel_reason' => $reason,
        ])->save();
        $this->log($order, $actor, 'cancelled', $from, 'cancelled', $note);
    }

    private function startShipment(Order $order, array $data): void
    {
        $order->shipment()->updateOrCreate([], [
            'carrier' => $data['carrier'],
            'tracking_code' => $data['tracking_code'] ?? null,
            'status' => 'shipping',
            'shipped_at' => now(),
            'address_snapshot' => $order->shipping_address,
        ]);
    }

    private function complete(Order $order): void
    {
        $order->completed_at = now();
        if ($order->payment_method === 'cod') {
            $order->payment_status = 'paid'; // The courier collected the cash on delivery.
        }
        $order->shipment()->update(['status' => 'delivered', 'delivered_at' => now()]);
    }

    private function log(Order $order, ?User $actor, string $action, ?string $from = null, ?string $to = null, ?string $note = null): void
    {
        $order->histories()->create([
            'actor_id' => $actor?->id,
            'action' => $action,
            'from_status' => $from,
            'to_status' => $to,
            'note' => $note,
        ]);
    }
}
