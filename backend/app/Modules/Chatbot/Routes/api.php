<?php

use App\Modules\Chatbot\Http\Controllers\ChatbotController;
use Illuminate\Support\Facades\Route;

Route::post('chatbot/message', [ChatbotController::class, 'message']);
