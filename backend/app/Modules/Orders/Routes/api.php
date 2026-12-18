<?php

use App\Modules\Orders\Http\Controllers\OrderController;
use Illuminate\Support\Facades\Route;

Route::middleware('auth:sanctum')->group(function () {
    Route::get('my/orders', [OrderController::class, 'myOrders']);
    Route::get('my/orders/{id}', [OrderController::class, 'myOrderShow']);
    Route::post('my/orders/{id}/cancel', [OrderController::class, 'cancelMyOrder']);
});

Route::middleware(['auth:sanctum', 'role:ADMIN,EMPLOYEE'])->prefix('admin')->group(function () {
    Route::get('orders', [OrderController::class, 'adminIndex']);
    Route::get('orders/{id}', [OrderController::class, 'adminShow']);
    Route::patch('orders/{id}/status', [OrderController::class, 'updateStatus']);
});
