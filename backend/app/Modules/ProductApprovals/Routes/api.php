<?php

use App\Modules\ProductApprovals\Http\Controllers\ProductApprovalController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth:sanctum', 'role:ADMIN,EMPLOYEE'])->prefix('admin')->whereNumber('id')->group(function () {
    Route::get('product-approvals', [ProductApprovalController::class, 'index']);
    Route::post('product-approvals', [ProductApprovalController::class, 'store']);
    Route::get('product-approvals/{id}', [ProductApprovalController::class, 'show']);
    Route::post('product-approvals/{id}/approve', [ProductApprovalController::class, 'approve'])->middleware('role:ADMIN');
    Route::post('product-approvals/{id}/reject', [ProductApprovalController::class, 'reject'])->middleware('role:ADMIN');
    Route::post('product-approvals/{id}/resubmit', [ProductApprovalController::class, 'resubmit'])->middleware('role:EMPLOYEE');
    Route::post('product-approvals/{id}/cancel', [ProductApprovalController::class, 'cancel']);
});
