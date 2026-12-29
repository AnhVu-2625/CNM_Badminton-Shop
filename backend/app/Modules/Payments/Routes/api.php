<?php

use App\Modules\Payments\Http\Controllers\StripeController;
use Illuminate\Support\Facades\Route;

// Public Stripe webhook verified via Stripe-Signature HMAC header
Route::post('payments/stripe/webhook', [StripeController::class, 'webhook']);

Route::middleware(['auth:sanctum', 'role:CUSTOMER'])->group(function () {
    Route::post('payments/orders/{orderId}/stripe-session', [StripeController::class, 'createSession'])->name('payments.stripe.session');
});

Route::middleware('auth:sanctum')->group(function () {
    Route::get('payments/orders/{orderId}', [StripeController::class, 'orderStatus']);
});

Route::middleware(['auth:sanctum', 'role:ADMIN,EMPLOYEE'])->prefix('admin')->group(function () {
    Route::get('payments', [StripeController::class, 'adminIndex']);
    Route::get('payments/{id}', [StripeController::class, 'adminShow']);
    Route::post('payments/orders/{orderId}/cod-collect', [StripeController::class, 'collectCod']);
    Route::post('payments/orders/{orderId}/refund', [StripeController::class, 'refund']);
});
