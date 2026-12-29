<?php

namespace App\Modules\Chatbot\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Chatbot\Http\Requests\SendMessageRequest;
use App\Modules\Chatbot\Services\ChatbotService;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Auth;

class ChatbotController extends Controller
{
    public function __construct(private readonly ChatbotService $chatbot)
    {
    }

    public function message(SendMessageRequest $request)
    {
        $user = $request->user('sanctum') ?? Auth::guard('sanctum')->user();
        $history = $request->validated('history', []);
        $message = (string) ($request->validated('message') ?? '');
        $uploaded = $request->file('attachments', []);
        $attachments = [];

        if (is_array($uploaded)) {
            foreach ($uploaded as $file) {
                if (! $file instanceof UploadedFile || ! $file->isValid()) {
                    continue;
                }
                $mime = (string) ($file->getMimeType() ?: $file->getClientMimeType() ?: 'application/octet-stream');
                $kind = str_starts_with($mime, 'image/')
                    ? 'image'
                    : (str_starts_with($mime, 'video/') ? 'video' : 'file');

                $item = [
                    'name' => $file->getClientOriginalName(),
                    'mime' => $mime,
                    'size' => (int) ($file->getSize() ?: 0),
                    'kind' => $kind,
                ];

                // Chỉ mã hóa ảnh <= 4MB sang base64 để gửi trực tiếp vào Gemini Vision phía server.
                if ($kind === 'image' && $item['size'] > 0 && $item['size'] <= 4 * 1024 * 1024) {
                    $raw = @file_get_contents($file->getRealPath());
                    if (is_string($raw) && $raw !== '') {
                        $item['data_url'] = 'data:'.$mime.';base64,'.base64_encode($raw);
                    }
                }

                $attachments[] = $item;
            }
        }

        $result = $this->chatbot->respond(
            $message,
            $user,
            is_array($history) ? $history : [],
            $attachments,
        );

        return response()->json([
            'data' => [
                'reply' => $result['reply'],
                'mode' => $result['mode'],
                'products' => $result['products'] ?? [],
                'orders' => $result['orders'] ?? [],
                'attachments' => $result['attachments'] ?? [],
            ],
        ]);
    }
}
