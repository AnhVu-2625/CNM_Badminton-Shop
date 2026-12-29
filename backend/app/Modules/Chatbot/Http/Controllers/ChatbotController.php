<?php

namespace App\Modules\Chatbot\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Chatbot\Http\Requests\SendMessageRequest;
use App\Modules\Chatbot\Services\ChatbotService;
use Illuminate\Support\Facades\Auth;

class ChatbotController extends Controller
{
    public function __construct(private readonly ChatbotService $chatbot)
    {
    }

    public function message(SendMessageRequest $request)
    {
        $user = $request->user('sanctum') ?? Auth::guard('sanctum')->user();
        $result = $this->chatbot->respond($request->validated('message'), $user);

        return response()->json([
            'data' => [
                'reply' => $result['reply'],
                'mode' => $result['mode'],
                'products' => $result['products'] ?? [],
                'orders' => $result['orders'] ?? [],
            ],
        ]);
    }
}
