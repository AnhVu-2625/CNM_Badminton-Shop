<?php

use App\Modules\ProductApprovals\Http\Controllers\ProductApprovalController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth:sanctum', 'role:ADMIN,EMPLOYEE'])->prefix('admin')->group(function () {
    Route::get('product-approvals', [ProductApprovalController::class, 'index']);
    Route::post('product-approvals', [ProductApprovalController::class, 'store']);
    Route::get('product-approvals/{id}', [ProductApprovalController::class, 'show']);
    Route::post('product-approvals/{id}/approve', [ProductApprovalController::class, 'approve']);
    Route::post('product-approvals/{id}/reject', [ProductApprovalController::class, 'reject']);
    Route::post('product-approvals/{id}/cancel', [ProductApprovalController::class, 'cancel']);
});
