<?php

namespace App\Modules\Reviews\Http\Requests;

use App\Modules\Reviews\Models\Review;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ModerateReviewRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'status' => ['required', 'string', Rule::in(Review::STATUSES)],
        ];
    }

    public function messages(): array
    {
        return [
            'status.in' => 'Trạng thái kiểm duyệt chỉ nhận pending, approved hoặc hidden.',
        ];
    }
}
