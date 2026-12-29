<?php

namespace App\Modules\Orders\Http\Requests;

use App\Modules\Orders\Models\Order;
use App\Modules\Orders\Services\OrderAccess;
use App\Modules\Orders\Services\OrderWorkflow;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Carbon;
use Illuminate\Validation\Rule;

class ListOrdersRequest extends FormRequest
{
    /** Work lists. The dashboard (M13) counts and links to the same ones, so a number always matches its page. */
    public const QUEUES = ['open', 'to_confirm', 'awaiting_transfer', 'cancel_requests', 'needs_refund', 'unassigned', 'mine', 'my_work'];

    private const OPEN = ['pending', 'confirmed', 'processing', 'shipping'];

    public function rules(): array
    {
        return [
            'status' => ['nullable', Rule::in(array_keys(OrderWorkflow::LABELS))],
            'queue' => ['nullable', Rule::in(self::QUEUES)],
            'payment_status' => 'nullable|in:unpaid,pending,paid,failed,refunded,partial_refund',
            'assigned_to' => 'nullable|integer|min:1',
            'source' => 'nullable|in:online,pos',
            'q' => 'nullable|string|max:100',
            'from' => 'nullable|date_format:Y-m-d',
            'to' => 'nullable|date_format:Y-m-d|after_or_equal:from',
            'per_page' => 'nullable|integer|min:1|max:50',
            'page' => 'nullable|integer|min:1',
        ];
    }

    public function messages(): array
    {
        return ['to.after_or_equal' => 'Ngày kết thúc phải từ ngày bắt đầu trở đi.'];
    }

    public function search(Builder $orders): Builder
    {
        $term = '%'.addcslashes(mb_strtolower(trim((string) $this->validated('q'))), '%_\\').'%';

        return $orders
            ->when($this->validated('q'), fn ($query) => $query->where(function ($q) use ($term) {
                foreach (['code', 'customer_name', 'customer_phone'] as $column) {
                    $q->orWhereRaw("lower($column) like ? escape '\\'", [$term]);
                }
            }))
            ->when($this->validated('payment_status'), fn ($query, $value) => $query->where('payment_status', $value))
            ->when($this->validated('source'), fn ($query, $value) => $query->where('source', $value))
            ->when($this->validated('assigned_to'), fn ($query, $value) => $query->where('assigned_to', $value))
            ->when($this->validated('from'), fn ($query, $value) => $query->where('created_at', '>=', self::shopDay($value)))
            ->when($this->validated('to'), fn ($query, $value) => $query->where('created_at', '<', self::shopDay($value)->addDay()));
    }

    public function narrow(Builder $orders): Builder
    {
        return $orders
            ->when($this->validated('status'), fn ($query, $value) => $query->where('status', $value))
            ->when($this->validated('queue'), fn ($query, $value) => self::queue($query, $value, $this->user()->id));
    }

    /** Timestamps are stored in UTC, but a day in the shop starts at midnight in Vietnam. */
    public static function shopDay(string $date): Carbon
    {
        return Carbon::parse($date, 'Asia/Ho_Chi_Minh')->utc();
    }

    public static function queue(Builder $orders, string $queue, int $userId): Builder
    {
        return match ($queue) {
            'open' => self::actionable($orders->whereIn('status', self::OPEN)),
            'to_confirm' => self::actionable($orders->where('status', 'pending')),
            'awaiting_transfer' => $orders->where('status', 'pending')->where('payment_method', 'bank_transfer')->where('payment_status', 'pending'),
            'needs_refund' => $orders->where('status', 'cancelled')->where('payment_status', 'paid'),
            'my_work' => self::actionable($orders->where('assigned_to', $userId)->whereIn('status', self::OPEN)),
            'cancel_requests' => $orders->whereNotNull('cancel_requested_at'),
            'unassigned' => $orders->whereIn('status', self::OPEN)->where(fn ($q) => $q->whereNull('assigned_to')
                // Locked, deleted or without the permission any more: nobody is working on it.
                ->orWhereNotIn('assigned_to', app(OrderAccess::class)->staff()->select('users.id'))),
            'mine' => $orders->where('assigned_to', $userId),
        };
    }

    /** Leaves out prepaid orders the customer has not paid yet: nobody can process them. Mirrors Order::isAwaitingPayment(). */
    public static function actionable(Builder $orders): Builder
    {
        return $orders->where(fn ($q) => $q->where('status', '!=', 'pending')->orWhereNotIn('payment_method', Order::PREPAID)->orWhere('payment_status', 'paid'));
    }
}
