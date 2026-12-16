<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\CatalogController;
use App\Http\Controllers\Api\V1\ProductApprovalController;
use App\Http\Controllers\Api\V1\AdminProductController;
use App\Http\Controllers\Api\V1\CartController;
use App\Http\Controllers\Api\V1\OrderController;
use App\Http\Controllers\Api\V1\DashboardController;
use App\Http\Controllers\Api\V1\ChatbotController;

Route::prefix('v1')->group(function () {
    Route::prefix('auth')->group(function () {
        Route::post('register', [AuthController::class, 'register']);
        Route::post('login', [AuthController::class, 'login']);
        Route::post('forgot-password', [AuthController::class, 'forgotPassword']);
        Route::post('verify-otp', [AuthController::class, 'verifyOtp']);
        Route::post('reset-password', [AuthController::class, 'resetPassword']);
        Route::get('{provider}/redirect', [AuthController::class, 'socialRedirect']);
        Route::get('{provider}/callback', [AuthController::class, 'socialCallback']);
        Route::middleware('auth:sanctum')->group(function () {
            Route::post('logout', [AuthController::class, 'logout']);
            Route::get('me', [AuthController::class, 'me']);
        });
    });

    Route::get('categories', [CatalogController::class, 'categories']);
    Route::get('brands', [CatalogController::class, 'brands']);
    Route::get('products', [CatalogController::class, 'products']);
    Route::get('products/{slug}', [CatalogController::class, 'show']);
    Route::post('chatbot/message', [ChatbotController::class, 'message']);

    Route::get('cart', [CartController::class, 'show']);
    Route::post('cart/items', [CartController::class, 'addItem']);
    Route::patch('cart/items/{id}', [CartController::class, 'updateItem']);
    Route::delete('cart/items/{id}', [CartController::class, 'removeItem']);
    Route::post('checkout', [OrderController::class, 'checkout']);

    Route::middleware('auth:sanctum')->group(function () {
        Route::get('my/orders', [OrderController::class, 'myOrders']);
        Route::get('my/orders/{id}', [OrderController::class, 'myOrderShow']);
        Route::post('my/orders/{id}/cancel', [OrderController::class, 'cancelMyOrder']);

        Route::middleware('role:ADMIN,EMPLOYEE')->prefix('admin')->group(function () {
            Route::get('dashboard/stats', [DashboardController::class, 'stats']);
            Route::get('products', [AdminProductController::class, 'index']);
            Route::post('products', [AdminProductController::class, 'store']);
            Route::get('products/{id}', [AdminProductController::class, 'show']);
            Route::put('products/{id}', [AdminProductController::class, 'update']);
            Route::delete('products/{id}', [AdminProductController::class, 'destroy']);

            Route::get('product-approvals', [ProductApprovalController::class, 'index']);
            Route::post('product-approvals', [ProductApprovalController::class, 'store']);
            Route::get('product-approvals/{id}', [ProductApprovalController::class, 'show']);
            Route::post('product-approvals/{id}/approve', [ProductApprovalController::class, 'approve']);
            Route::post('product-approvals/{id}/reject', [ProductApprovalController::class, 'reject']);
            Route::post('product-approvals/{id}/cancel', [ProductApprovalController::class, 'cancel']);

            Route::get('orders', [OrderController::class, 'adminIndex']);
            Route::get('orders/{id}', [OrderController::class, 'adminShow']);
            Route::patch('orders/{id}/status', [OrderController::class, 'updateStatus']);
            Route::get('customers', [DashboardController::class, 'customers']);
            Route::get('inventory', [DashboardController::class, 'inventory']);
        });
    });
});
