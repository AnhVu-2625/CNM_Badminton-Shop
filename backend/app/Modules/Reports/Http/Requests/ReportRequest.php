<?php

namespace App\Modules\Reports\Http\Requests;

use App\Modules\Orders\Services\OrderAccess;
use App\Modules\Reports\Services\ReportPeriod;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

/** Reports require the effective view_reports permission, checked before filters. */
class ReportRequest extends FormRequest
{
    public function authorize(OrderAccess $access): bool
    {
        $access->requireActive($this->user());
        abort_unless($this->user()->hasPermission('view_reports'), 403, 'Bạn chưa được cấp quyền xem báo cáo.');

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
