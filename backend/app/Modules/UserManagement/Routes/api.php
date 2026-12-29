<?php

use App\Modules\UserManagement\Http\Controllers\CustomerController;
use App\Modules\UserManagement\Http\Controllers\UserController;
use Illuminate\Support\Facades\Route;
use App\Modules\UserManagement\Http\Controllers\PermissionController;
use App\Modules\UserManagement\Http\Controllers\PurchaseHistoryController;

Route::get('auth/permissions', [PermissionController::class, 'mine'])->middleware('auth:sanctum');

Route::middleware(['auth:sanctum', 'role:ADMIN,EMPLOYEE'])->prefix('admin')->group(function () {
    Route::get('customers', [CustomerController::class, 'customers']);
});
Route::middleware(['auth:sanctum', 'role:ADMIN'])->prefix('admin')->group(function () {
    Route::get('permissions', [PermissionController::class, 'index']);
    Route::get('users/{id}/permissions', [PermissionController::class, 'show'])->whereNumber('id');
    Route::put('users/{id}/permissions', [PermissionController::class, 'update'])->whereNumber('id');
    Route::get('users/{id}/purchase-history', [PurchaseHistoryController::class, 'index'])->whereNumber('id');
    Route::get('roles', [UserController::class, 'roles']);
    Route::get('users', [UserController::class, 'index']);
    Route::post('users', [UserController::class, 'store']);
    Route::get('users/{id}', [UserController::class, 'show'])->whereNumber('id');
    Route::put('users/{id}', [UserController::class, 'update'])->whereNumber('id');
    Route::delete('users/{id}', [UserController::class, 'destroy'])->whereNumber('id');
});
