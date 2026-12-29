<?php

use App\Modules\Inventory\Http\Controllers\InventoryController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth:sanctum', 'role:ADMIN,EMPLOYEE'])->prefix('admin')->group(function () {
    Route::get('inventory', [InventoryController::class, 'inventory']);
    Route::post('inventory/receipts', [InventoryController::class, 'receive']);
    Route::post('inventory/transactions', [InventoryController::class, 'correct']);
    Route::get('inventory/{id}', [InventoryController::class, 'show'])->whereNumber('id');
});
