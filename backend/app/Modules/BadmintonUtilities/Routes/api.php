<?php

use App\Modules\BadmintonUtilities\Http\Controllers\SettingsController;
use App\Modules\BadmintonUtilities\Http\Controllers\UtilitiesController;
use Illuminate\Support\Facades\Route;

Route::prefix('utilities')->controller(UtilitiesController::class)->group(function () {
    Route::get('options', 'options');
    Route::post('quiz', 'quiz');
    Route::get('compare', 'compare');
    Route::get('size', 'size');
    Route::get('products/{product}', 'product')->whereNumber('product');
    Route::post('quote', 'quote');
    Route::put('reminders/{order}', 'reminder')->whereNumber('order')->middleware(['auth:sanctum', 'role:CUSTOMER']);
});
Route::prefix('admin/utilities')->middleware(['auth:sanctum', 'role:ADMIN'])->controller(SettingsController::class)->group(function () {
    Route::get('/', 'index');
    Route::post('{kind}', 'save');
    Route::put('{kind}/{id}', 'save')->whereNumber('id');
    Route::delete('{kind}/{id}', 'remove')->whereNumber('id');
});
