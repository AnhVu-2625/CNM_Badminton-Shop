<?php

use App\Modules\CartCheckout\Http\Controllers\CartController;
use App\Modules\CartCheckout\Http\Controllers\CheckoutController;
use App\Modules\CartCheckout\Http\Controllers\CounterSaleController;
use Illuminate\Support\Facades\Route;

Route::get('cart', [CartController::class, 'show']);

Route::middleware('throttle:120,1,cart')->group(function () {
    Route::post('cart/items', [CartController::class, 'addItem']);
    Route::patch('cart/items/{id}', [CartController::class, 'updateItem'])->whereNumber('id');
    Route::delete('cart/items/{id}', [CartController::class, 'removeItem'])->whereNumber('id');
    Route::delete('cart', [CartController::class, 'clear']);
});

Route::middleware(['auth:sanctum', 'role:CUSTOMER', 'throttle:60,1,checkout'])->group(function () {
    Route::get('checkout', [CheckoutController::class, 'preview']);
    Route::post('checkout', [CheckoutController::class, 'checkout']);
});

Route::middleware(['auth:sanctum', 'role:ADMIN,EMPLOYEE', 'throttle:120,1,counter'])->prefix('admin/counter')->group(function () {
    Route::get('products', [CounterSaleController::class, 'products']);
    Route::post('orders', [CounterSaleController::class, 'store']);
});
