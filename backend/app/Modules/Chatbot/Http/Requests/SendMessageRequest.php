<?php

namespace App\Modules\Chatbot\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class SendMessageRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $updates = [];
        if (is_string($this->input('message'))) {
            $updates['message'] = trim($this->input('message'));
        }
        $rawHistory = $this->input('history');
        if (is_string($rawHistory) && trim($rawHistory) !== '') {
            $decoded = json_decode($rawHistory, true);
            if (is_array($decoded)) {
                $updates['history'] = $decoded;
            }
        }
        if ($updates !== []) {
            $this->merge($updates);
        }
    }

    public function rules(): array
    {
        return [
            'message' => ['required_without:attachments', 'nullable', 'string', 'max:1000'],
            'attachments' => ['sometimes', 'array', 'max:3'],
            'attachments.*' => ['file', 'max:10240', 'mimes:jpg,jpeg,png,webp,gif,mp4,webm,mov,pdf,txt,doc,docx'],
            'history' => ['sometimes', 'array', 'max:10'],
            'history.*.role' => ['required_with:history', 'string', 'in:user,assistant'],
            'history.*.content' => ['required_with:history', 'string', 'max:1000'],
        ];
    }

    public function messages(): array
    {
        return [
            'message.required_without' => 'Vui lòng nhập câu hỏi hoặc đính kèm ảnh/video/tệp cho trợ lý.',
            'message.max' => 'Câu hỏi tối đa 1000 ký tự.',
            'attachments.max' => 'Chỉ đính kèm tối đa 3 tệp mỗi lượt gửi.',
            'attachments.*.max' => 'Mỗi tệp đính kèm tối đa 10MB.',
            'attachments.*.mimes' => 'Chỉ hỗ trợ ảnh (JPG/PNG/WebP/GIF), video (MP4/WebM/MOV) hoặc tài liệu (PDF/TXT/DOC/DOCX).',
        ];
    }
}
