<?php

namespace App\Modules\Orders\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class MoveOrderRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'status' => 'required|in:confirmed,shipping,completed,cancelled',
            'carrier' => 'required_if:status,shipping|nullable|string|max:120',
            'tracking_code' => 'nullable|string|max:120',
            'note' => 'required_if:status,cancelled|nullable|string|max:500',
        ];
    }

    public function messages(): array
    {
        return [
            'status.*' => 'Trạng thái không hợp lệ.',
            'carrier.required_if' => 'Nhập đơn vị vận chuyển.',
            'note.required_if' => 'Nhập lý do hủy, khách sẽ thấy lý do này.',
            'note.max' => 'Ghi chú tối đa 500 ký tự.',
        ];
    }
}
