<?php

namespace App\Modules\CartCheckout\Http\Requests;

use App\Modules\CartCheckout\Services\CartService;
use Illuminate\Foundation\Http\FormRequest;

class CartItemRequest extends FormRequest
{
    public function rules(): array
    {
        $quantity = 'integer|min:1|max:'.CartService::MAX_PER_LINE;

        return $this->isMethod('post')
            ? ['variant_id' => 'required|integer|min:1', 'quantity' => 'sometimes|'.$quantity, 'stringing' => 'nullable|array', 'stringing.variant_id' => 'required_with:stringing|integer|min:1', 'stringing.kg' => 'required_with:stringing|numeric|between:1,20']
            : ['quantity' => 'required|'.$quantity];
    }

    public function messages(): array
    {
        return [
            'variant_id.*' => 'Phiên bản sản phẩm không hợp lệ.',
            'quantity.*' => 'Số lượng phải là số nguyên từ 1 đến '.CartService::MAX_PER_LINE.'.',
        ];
    }
}
