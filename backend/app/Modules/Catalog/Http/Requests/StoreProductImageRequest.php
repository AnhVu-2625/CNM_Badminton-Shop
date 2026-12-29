<?php

namespace App\Modules\Catalog\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreProductImageRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'path' => ['required_without:file', 'nullable', 'string', 'max:500'],
            'file' => ['required_without:path', 'nullable', 'file', 'mimes:jpeg,jpg,png,webp,gif,mp4,webm,mov', 'max:10240'],
            'variant_id' => ['nullable', 'integer', 'exists:product_variants,id'],
            'is_primary' => ['boolean'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
        ];
    }

    public function messages(): array
    {
        return [
            'file.mimes' => 'Chỉ hỗ trợ ảnh (JPG/PNG/WebP/GIF) hoặc video (MP4/WebM/MOV).',
            'file.max' => 'Tệp ảnh/video sản phẩm tối đa 10MB.',
        ];
    }
}
