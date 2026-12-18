<?php

use App\Modules\CartCheckout\Http\Controllers\CartController;
use App\Modules\CartCheckout\Http\Controllers\CheckoutController;
use Illuminate\Support\Facades\Route;

Route::get('cart', [CartController::class, 'show']);

Route::post('cart/items', [CartController::class, 'addItem']);

Route::patch('cart/items/{id}', [CartController::class, 'updateItem']);

Route::delete('cart/items/{id}', [CartController::class, 'removeItem']);

Route::post('checkout', [CheckoutController::class, 'checkout']);
