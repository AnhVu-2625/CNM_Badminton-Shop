<?php

use App\Modules\Orders\Http\Controllers\AdminOrderController;
use App\Modules\Orders\Http\Controllers\OrderController;
use Illuminate\Support\Facades\Route;

Route::middleware('auth:sanctum')->prefix('my/orders')->group(function () {
    Route::get('/', [OrderController::class, 'index']);
    Route::get('{id}', [OrderController::class, 'show'])->whereNumber('id');
    Route::post('{id}/cancel', [OrderController::class, 'cancel'])->whereNumber('id');
});

Route::middleware(['auth:sanctum', 'role:ADMIN,EMPLOYEE'])->prefix('admin/orders')->group(function () {
    Route::get('/', [AdminOrderController::class, 'index']);
    Route::get('staff', [AdminOrderController::class, 'staff']);
    Route::get('{id}', [AdminOrderController::class, 'show'])->whereNumber('id');
    Route::patch('{id}/status', [AdminOrderController::class, 'updateStatus'])->whereNumber('id');
    Route::patch('{id}/assignee', [AdminOrderController::class, 'assign'])->whereNumber('id');
    Route::post('{id}/failed-delivery', [AdminOrderController::class, 'reportFailedDelivery'])->whereNumber('id');
    Route::post('{id}/transfer', [AdminOrderController::class, 'confirmTransfer'])->whereNumber('id');
    Route::post('{id}/refund', [AdminOrderController::class, 'refundTransfer'])->whereNumber('id');
    Route::post('{id}/void', [AdminOrderController::class, 'voidCounterSale'])->whereNumber('id');
    Route::post('{id}/cancel-request', [AdminOrderController::class, 'answerCancelRequest'])->whereNumber('id');
});
