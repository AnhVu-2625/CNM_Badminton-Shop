<?php

use App\Modules\Promotions\Http\Controllers\PromotionController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth:sanctum', 'role:CUSTOMER'])->group(function () {
    Route::post('coupons/validate', [PromotionController::class, 'validateCoupon']);
});

Route::middleware(['auth:sanctum', 'role:ADMIN,EMPLOYEE', \App\Modules\UserManagement\Http\Middleware\EnsurePermission::class.':manage_promotions'])->prefix('admin')->group(function () {
    Route::get('promotions', [PromotionController::class, 'index']);
    Route::get('promotions/{id}', [PromotionController::class, 'show']);
    Route::post('promotions', [PromotionController::class, 'store']);
    Route::put('promotions/{id}', [PromotionController::class, 'update']);
    Route::patch('promotions/{id}/status', [PromotionController::class, 'toggleStatus']);
    Route::post('promotions/{id}/coupons', [PromotionController::class, 'storeCoupon']);
    Route::patch('coupons/{couponId}/status', [PromotionController::class, 'toggleCouponStatus']);
});
