<?php

namespace App\Modules\Reviews\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class UpdateReviewRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    public function rules(): array
    {
        return [
            'rating' => ['sometimes', 'required', 'integer', 'between:1,5'],
            'content' => ['sometimes', 'nullable', 'string', 'max:2000'],
            'images' => ['sometimes', 'nullable', 'array', 'max:5'],
            'images.*' => ['string', 'max:500'],
        ];
    }

    public function messages(): array
    {
        return [
            'rating.between' => 'Điểm đánh giá phải từ 1 đến 5 sao.',
            'content.max' => 'Nội dung đánh giá tối đa 2000 ký tự.',
            'images.max' => 'Bạn chỉ có thể đính kèm tối đa 5 ảnh.',
            'images.*.max' => 'Đường dẫn ảnh quá dài.',
        ];
    }
}
