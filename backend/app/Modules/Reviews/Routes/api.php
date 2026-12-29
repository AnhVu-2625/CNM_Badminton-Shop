<?php

use App\Modules\Reviews\Http\Controllers\ReviewController;
use Illuminate\Support\Facades\Route;

// Công khai: khách vãng lai và khách hàng xem đánh giá đã duyệt của sản phẩm.
Route::get('products/{product}/reviews', [ReviewController::class, 'publicIndex']);

Route::middleware('auth:sanctum')->group(function () {
    Route::get('reviews/mine', [ReviewController::class, 'mine']);
    Route::get('reviews/eligible', [ReviewController::class, 'eligible']);
    Route::post('reviews/images', [ReviewController::class, 'uploadImage']);
    Route::post('reviews', [ReviewController::class, 'store']);
    Route::match(['put', 'patch'], 'reviews/{review}', [ReviewController::class, 'update']);
    Route::delete('reviews/{review}', [ReviewController::class, 'destroy']);
});

// Kiểm duyệt chỉ dành cho Admin (nhân viên không vượt quyền).
Route::middleware(['auth:sanctum', 'role:ADMIN'])->prefix('admin')->group(function () {
    Route::get('reviews', [ReviewController::class, 'adminIndex']);
    Route::patch('reviews/{review}/status', [ReviewController::class, 'moderate']);
});
