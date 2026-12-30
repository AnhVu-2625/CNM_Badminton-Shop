<?php

namespace App\Modules\Promotions\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class StorePromotionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->hasPermission('manage_promotions') ?? false;
    }

    protected function prepareForValidation(): void
    {
        if ($this->has('code') && is_string($this->input('code'))) {
            $this->merge(['code' => strtoupper(trim($this->input('code')))]);
        }
        if ($this->has('coupons') && is_array($this->input('coupons'))) {
            $coupons = array_map(function ($c) {
                if (is_array($c) && isset($c['code']) && is_string($c['code'])) {
                    $c['code'] = strtoupper(trim($c['code']));
                }

                return $c;
            }, $this->input('coupons'));
            $this->merge(['coupons' => $coupons]);
        }
    }

    public function rules(): array
    {
        return [
            'name' => 'required|string|max:150',
            'type' => 'required|in:percent,fixed',
            'value' => 'required|numeric|gt:0',
            'starts_at' => 'nullable|date',
            'ends_at' => 'nullable|date|after_or_equal:starts_at',
            'is_active' => 'sometimes|boolean',
            'usage_limit' => 'nullable|integer|min:1',
            'per_user_limit' => 'nullable|integer|min:1',
            'min_order_amount' => 'nullable|numeric|min:0',
            'max_discount_amount' => 'nullable|numeric|min:0',
            'description' => 'nullable|string|max:1000',
            'code' => 'nullable|string|max:50|alpha_dash|unique:coupons,code',
            'coupon_usage_limit' => 'nullable|integer|min:1',
            'coupons' => 'nullable|array',
            'coupons.*.code' => 'required_with:coupons|string|max:50|alpha_dash|distinct|unique:coupons,code',
            'coupons.*.is_active' => 'sometimes|boolean',
            'coupons.*.usage_limit' => 'nullable|integer|min:1',
            'conditions' => 'nullable|array',
            'conditions.*.condition_type' => 'required_with:conditions|string|in:min_quantity,first_order_only,category_ids,brand_ids,product_ids',
            'conditions.*.condition_value' => 'nullable|array',
        ];
    }

    public function after(): array
    {
        return [
            function (Validator $validator) {
                if ($this->input('type') === 'percent' && (float) $this->input('value') > 100) {
                    $validator->errors()->add('value', 'Giảm theo phần trăm không được vượt quá 100%.');
                }
            },
        ];
    }
}
