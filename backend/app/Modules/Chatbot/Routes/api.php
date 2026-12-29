<?php

use App\Modules\Chatbot\Http\Controllers\ChatbotController;
use Illuminate\Support\Facades\Route;

// Công khai cho khách vãng lai và khách hàng; giới hạn 30 request/phút/IP.
Route::post('chatbot/message', [ChatbotController::class, 'message'])
    ->middleware('throttle:30,1');
