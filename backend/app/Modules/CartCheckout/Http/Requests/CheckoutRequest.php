<?php

namespace App\Modules\CartCheckout\Http\Requests;

use App\Modules\CartCheckout\Http\Requests\Concerns\NormalizesPhone;
use App\Modules\CartCheckout\Http\Requests\Concerns\ReadsIdempotencyKey;
use Illuminate\Foundation\Http\FormRequest;

class CheckoutRequest extends FormRequest
{
    use NormalizesPhone, ReadsIdempotencyKey;

    /** Order only these variants of the cart. Left out: the whole cart. */
    public const CHOSEN_LINES = [
        'variant_ids' => 'nullable|array|min:1|max:200',
        'variant_ids.*' => 'integer|min:1',
    ];

    public function rules(): array
    {
        return [
            ...self::CHOSEN_LINES,
            'address_id' => 'nullable|integer|min:1',
            'customer_name' => 'required_without:address_id|nullable|string|max:120',
            'customer_phone' => ['required_without:address_id', 'nullable', 'string', 'regex:/^0\d{9,10}$/'],
            'customer_email' => 'nullable|email|max:255',
            'shipping_address' => 'required_without:address_id|nullable|array',
            'shipping_address.line1' => 'required_without:address_id|nullable|string|max:255',
            'shipping_address.line2' => 'nullable|string|max:255',
            'shipping_address.ward' => 'nullable|string|max:120',
            'shipping_address.district' => 'nullable|string|max:120',
            'shipping_address.city' => 'required_without:address_id|nullable|string|max:120',
            'save_address' => 'boolean',
            'note' => 'nullable|string|max:500',
            'payment_method' => 'required|in:cod,bank_transfer,stripe',
            'coupon_code' => 'nullable|string|max:60',
            'expected_total' => 'nullable|integer|min:0',
        ];
    }

    public function messages(): array
    {
        return [
            'customer_name.*' => 'Vui lòng nhập họ tên người nhận (tối đa 120 ký tự).',
            'customer_phone.*' => 'Số điện thoại chưa đúng, ví dụ 0901234567.',
            'customer_email.*' => 'Email chưa đúng định dạng.',
            'shipping_address.required_without' => 'Vui lòng nhập địa chỉ giao hàng.',
            'shipping_address.line1.*' => 'Vui lòng nhập số nhà, tên đường.',
            'shipping_address.city.*' => 'Vui lòng nhập tỉnh/thành phố.',
            'note.max' => 'Ghi chú tối đa 500 ký tự.',
            'payment_method.*' => 'Phương thức thanh toán không hợp lệ.',
        ];
    }
}
