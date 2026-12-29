<?php

use App\Modules\Reports\Http\Controllers\DashboardController;
use App\Modules\Reports\Http\Controllers\ReportController;
use Illuminate\Support\Facades\Route;

// The role check lets both roles in; ReportRequest then allows admins only.
Route::middleware(['auth:sanctum', 'role:ADMIN,EMPLOYEE'])->prefix('admin')->group(function () {
    Route::get('dashboard/stats', [DashboardController::class, 'stats']);
    Route::get('reports/sales', [ReportController::class, 'sales']);
    Route::get('reports/stock', [ReportController::class, 'stock']);
    Route::get('reports/export', [ReportController::class, 'export'])->middleware('throttle:30,1');
});
