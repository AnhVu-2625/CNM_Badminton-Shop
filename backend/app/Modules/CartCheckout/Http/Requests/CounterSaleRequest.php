<?php

namespace App\Modules\CartCheckout\Http\Requests;

use App\Modules\CartCheckout\Services\CartService;
use App\Modules\CartCheckout\Services\CounterSale;
use Illuminate\Foundation\Http\FormRequest;

class CounterSaleRequest extends FormRequest
{
    /** Checked before the fields are, so an outsider learns nothing from the messages. */
    public function authorize(CounterSale $counter): bool
    {
        $counter->authorize($this->user());

        return true;
    }

    protected function prepareForValidation(): void
    {
        if (is_string($phone = $this->input('customer_phone'))) {
            $this->merge(['customer_phone' => preg_replace(['/[\s.\-()]/', '/^\+?84/'], ['', '0'], $phone)]);
        }
    }

    public function rules(): array
    {
        return [
            'items' => 'required|array|min:1|max:50',
            'items.*.variant_id' => 'required|integer|min:1|distinct',
            'items.*.quantity' => 'required|integer|min:1|max:'.CartService::MAX_PER_LINE,
            'customer_name' => 'nullable|string|max:120',
            'customer_phone' => ['nullable', 'string', 'regex:/^0\d{9,10}$/'],
            'note' => 'nullable|string|max:500',
            'payment_method' => 'required|in:pos_cash,pos_transfer',
            'expected_total' => 'nullable|integer|min:0',
        ];
    }

    public function messages(): array
    {
        return [
            'items.required' => 'Chọn ít nhất một sản phẩm.',
            'items.max' => 'Mỗi đơn tối đa 50 dòng sản phẩm.',
            'items.*.quantity.*' => 'Số lượng mỗi sản phẩm từ 1 đến '.CartService::MAX_PER_LINE.'.',
            'items.*.variant_id.*' => 'Sản phẩm trong đơn không hợp lệ hoặc bị lặp.',
            'customer_name.max' => 'Tên khách tối đa 120 ký tự.',
            'customer_phone.regex' => 'Số điện thoại chưa đúng, ví dụ 0901234567.',
            'note.max' => 'Ghi chú tối đa 500 ký tự.',
            'payment_method.*' => 'Chọn tiền mặt hoặc chuyển khoản.',
        ];
    }
}
