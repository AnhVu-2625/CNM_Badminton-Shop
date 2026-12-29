<?php

use App\Modules\Email\Http\Controllers\EmailController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth:sanctum', 'role:ADMIN'])->prefix('admin/emails')->group(function () {
    Route::get('/', [EmailController::class, 'index']);
    Route::post('test', [EmailController::class, 'test'])->middleware('throttle:3,1');
    Route::post('{id}/retry', [EmailController::class, 'retry'])->whereNumber('id')->middleware('throttle:5,1');
});
