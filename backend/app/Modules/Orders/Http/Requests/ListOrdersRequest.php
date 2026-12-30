<?php

namespace App\Modules\Orders\Http\Requests;

use App\Modules\Orders\Services\OrderQueues;
use App\Modules\Orders\Services\OrderWorkflow;
use App\Modules\Reports\Services\ReportPeriod;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ListOrdersRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'status' => ['nullable', Rule::in(array_keys(OrderWorkflow::LABELS))],
            'queue' => ['nullable', Rule::in(OrderQueues::NAMES)],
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

    /** Every filter except the tabs. */
    public function search(Builder $orders): Builder
    {
        return $orders
            ->when($this->validated('q'), fn ($query, $value) => $this->matchText($query, $value))
            ->when($this->validated('payment_status'), fn ($query, $value) => $query->where('payment_status', $value))
            ->when($this->validated('source'), fn ($query, $value) => $query->where('source', $value))
            ->when($this->validated('assigned_to'), fn ($query, $value) => $query->where('assigned_to', $value))
            ->when($this->validated('from'), fn ($query, $value) => $query->where('created_at', '>=', $this->shopDay($value)[0]))
            ->when($this->validated('to'), fn ($query, $value) => $query->where('created_at', '<', $this->shopDay($value)[1]));
    }

    /** The selected tab or work list. */
    public function narrow(Builder $orders, OrderQueues $queues): Builder
    {
        return $orders
            ->when($this->validated('status'), fn ($query, $value) => $query->where('status', $value))
            ->when($this->validated('queue'), fn ($query, $value) => $queues->filter($query, $value, $this->user()->id));
    }

    private function matchText(Builder $orders, string $text): Builder
    {
        $term = '%'.addcslashes(mb_strtolower(trim($text)), '%_\\').'%';

        return $orders->where(function ($query) use ($term) {
            foreach (['code', 'customer_name', 'customer_phone'] as $column) {
                $query->orWhereRaw("lower($column) like ? escape '\\'", [$term]);
            }
        });
    }

    /** @return array{0: CarbonImmutable, 1: CarbonImmutable} start and end of a Vietnam day in UTC, end excluded */
    private function shopDay(string $date): array
    {
        return ReportPeriod::between($date, $date)->bounds();
    }
}
