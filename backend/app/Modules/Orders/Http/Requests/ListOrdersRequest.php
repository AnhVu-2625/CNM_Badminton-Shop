<?php

namespace App\Modules\Orders\Http\Requests;

use App\Modules\Orders\Services\OrderWorkflow;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Carbon;
use Illuminate\Validation\Rule;

class ListOrdersRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'status' => ['nullable', Rule::in(array_keys(OrderWorkflow::LABELS))],
            'queue' => 'nullable|in:cancel_requests,unassigned,mine',
            'payment_status' => 'nullable|in:unpaid,pending,paid,failed,refunded,partial_refund',
            'assigned_to' => 'nullable|integer|min:1',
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
            ->when($this->validated('assigned_to'), fn ($query, $value) => $query->where('assigned_to', $value))
            ->when($this->validated('from'), fn ($query, $value) => $query->where('created_at', '>=', $this->shopDay($value)))
            ->when($this->validated('to'), fn ($query, $value) => $query->where('created_at', '<', $this->shopDay($value)->addDay()));
    }

    public function narrow(Builder $orders): Builder
    {
        return $orders
            ->when($this->validated('status'), fn ($query, $value) => $query->where('status', $value))
            ->when($this->validated('queue'), fn ($query, $value) => self::queue($query, $value, $this->user()->id));
    }

    /** Timestamps are stored in UTC, but a day in the shop starts at midnight in Vietnam. */
    private function shopDay(string $date): Carbon
    {
        return Carbon::parse($date, 'Asia/Ho_Chi_Minh')->utc();
    }

    public static function queue(Builder $orders, string $queue, int $userId): Builder
    {
        return match ($queue) {
            'cancel_requests' => $orders->whereNotNull('cancel_requested_at'),
            'unassigned' => $orders->whereNull('assigned_to')->whereNotIn('status', ['completed', 'cancelled', 'returned']),
            'mine' => $orders->where('assigned_to', $userId),
        };
    }
}
