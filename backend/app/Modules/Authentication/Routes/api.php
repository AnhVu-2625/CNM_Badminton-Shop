<?php

use App\Modules\Authentication\Http\Controllers\AuthController;
use App\Modules\Authentication\Http\Controllers\ProfileController;
use App\Modules\Authentication\Http\Controllers\RegistrationController;
use App\Modules\Authentication\Http\Controllers\SocialController;
use Illuminate\Support\Facades\Route;

Route::prefix('auth')->group(function () {
    Route::post('register', [RegistrationController::class, 'store'])->middleware('throttle:5,1');
    Route::post('register/verify-otp', [RegistrationController::class, 'verify'])->middleware('throttle:10,1');
    Route::post('register/resend-otp', [RegistrationController::class, 'resend'])->middleware('throttle:5,1');
    Route::post('login', [AuthController::class, 'login'])->middleware('throttle:30,1');
    Route::post('forgot-password', [AuthController::class, 'forgotPassword'])->middleware('throttle:5,1');
    Route::post('verify-otp', [AuthController::class, 'verifyOtp'])->middleware('throttle:10,1');
    Route::post('reset-password', [AuthController::class, 'resetPassword'])->middleware('throttle:10,1');
    Route::get('providers', [SocialController::class, 'providers']);
    Route::post('social/exchange', [SocialController::class, 'exchange'])->middleware('throttle:10,1');
    Route::middleware('web')->group(function () {
        Route::get('{provider}/redirect', [SocialController::class, 'redirect'])->whereIn('provider', ['google', 'facebook']);
        Route::get('{provider}/callback', [SocialController::class, 'callback'])->whereIn('provider', ['google', 'facebook']);
    });
    Route::middleware('auth:sanctum')->group(function () {
        Route::post('logout', [AuthController::class, 'logout']);
        Route::post('logout-all', [AuthController::class, 'logoutAll']);
        Route::get('me', [AuthController::class, 'me']);
        Route::get('profile', [ProfileController::class, 'show']);
        Route::put('profile', [ProfileController::class, 'update']);
        Route::put('password', [ProfileController::class, 'password'])->middleware('throttle:5,1');
        Route::post('social/{provider}/link', [SocialController::class, 'link'])->whereIn('provider', ['google', 'facebook']);
        Route::post('addresses', [ProfileController::class, 'storeAddress']);
        Route::put('addresses/{id}', [ProfileController::class, 'updateAddress'])->whereNumber('id');
        Route::delete('addresses/{id}', [ProfileController::class, 'deleteAddress'])->whereNumber('id');
    });
});
