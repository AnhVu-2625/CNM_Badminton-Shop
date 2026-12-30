<?php

namespace App\Modules\Promotions\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class UpdatePromotionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->hasPermission('manage_promotions') ?? false;
    }

    public function rules(): array
    {
        return [
            'name' => 'sometimes|required|string|max:150',
            'type' => 'sometimes|required|in:percent,fixed',
            'value' => 'sometimes|required|numeric|gt:0',
            'starts_at' => 'nullable|date',
            'ends_at' => 'nullable|date|after_or_equal:starts_at',
            'is_active' => 'sometimes|boolean',
            'usage_limit' => 'nullable|integer|min:1',
            'per_user_limit' => 'nullable|integer|min:1',
            'min_order_amount' => 'nullable|numeric|min:0',
            'max_discount_amount' => 'nullable|numeric|min:0',
            'description' => 'nullable|string|max:1000',
            'conditions' => 'nullable|array',
            'conditions.*.condition_type' => 'required_with:conditions|string|in:min_quantity,first_order_only,category_ids,brand_ids,product_ids',
            'conditions.*.condition_value' => 'nullable|array',
        ];
    }

    public function after(): array
    {
        return [
            function (Validator $validator) {
                $type = $this->input('type');
                $value = $this->input('value');
                if ($type === 'percent' && $value !== null && (float) $value > 100) {
                    $validator->errors()->add('value', 'Giảm theo phần trăm không được vượt quá 100%.');
                }
            },
        ];
    }
}
