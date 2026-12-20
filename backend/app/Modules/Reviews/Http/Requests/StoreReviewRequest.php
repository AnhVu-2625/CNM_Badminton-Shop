<?php

namespace App\Modules\Reviews\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreReviewRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    public function rules(): array
    {
        return [
            'order_item_id' => ['required', 'integer', 'exists:order_items,id'],
            'product_id' => ['required', 'integer', 'exists:products,id'],
            'rating' => ['required', 'integer', 'between:1,5'],
            'content' => ['nullable', 'string', 'max:2000'],
            'images' => ['nullable', 'array', 'max:5'],
            'images.*' => ['string', 'max:500'],
        ];
    }

    public function messages(): array
    {
        return [
            'order_item_id.required' => 'Vui lòng chọn sản phẩm trong đơn hàng đã hoàn thành.',
            'order_item_id.exists' => 'Không tìm thấy sản phẩm trong đơn hàng.',
            'product_id.required' => 'Thiếu thông tin sản phẩm cần đánh giá.',
            'product_id.exists' => 'Sản phẩm không tồn tại.',
            'rating.required' => 'Vui lòng chấm điểm sản phẩm.',
            'rating.between' => 'Điểm đánh giá phải từ 1 đến 5 sao.',
            'content.max' => 'Nội dung đánh giá tối đa 2000 ký tự.',
            'images.max' => 'Bạn chỉ có thể đính kèm tối đa 5 ảnh.',
            'images.*.max' => 'Đường dẫn ảnh quá dài.',
        ];
    }
}
