<?php

namespace App\Modules\Reports\Http\Requests;

use App\Modules\Orders\Services\OrderAccess;
use App\Modules\Reports\Services\ReportPeriod;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

/** Shop-wide figures: admins only (specification, Module 13), checked before the filters are. */
class ReportRequest extends FormRequest
{
    public function authorize(OrderAccess $access): bool
    {
        $access->requireAdmin($this->user());

        return true;
    }

    public function rules(): array
    {
        return [
            'from' => 'nullable|date_format:Y-m-d',
            'to' => 'nullable|date_format:Y-m-d',
            'type' => 'nullable|in:revenue,orders,products,stock',
            'low' => 'nullable|boolean',
            'per_page' => 'nullable|integer|min:1|max:50',
            'page' => 'nullable|integer|min:1',
        ];
    }

    public function messages(): array
    {
        return [
            'from.date_format' => 'Ngày bắt đầu không hợp lệ.',
            'to.date_format' => 'Ngày kết thúc không hợp lệ.',
            'type.in' => 'Loại báo cáo không hợp lệ.',
        ];
    }

    public function after(): array
    {
        return [function (Validator $validator) {
            if ($validator->errors()->isNotEmpty()) {
                return;
            }
            $period = ReportPeriod::between($this->input('from'), $this->input('to'));
            if ($period->from > $period->to) {
                $validator->errors()->add('to', 'Ngày kết thúc phải từ ngày bắt đầu trở đi.');
            } elseif ($period->days() > ReportPeriod::MAX_DAYS) {
                $validator->errors()->add('to', 'Mỗi lần xem tối đa '.ReportPeriod::MAX_DAYS.' ngày.');
            }
        }];
    }

    public function period(): ReportPeriod
    {
        return ReportPeriod::between($this->validated('from'), $this->validated('to'));
    }
}
