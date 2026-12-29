<?php

use App\Modules\Inventory\Http\Controllers\InventoryController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth:sanctum', 'role:ADMIN,EMPLOYEE'])->prefix('admin')->group(function () {
    Route::get('inventory', [InventoryController::class, 'inventory']);
    Route::get('inventory/transactions', [InventoryController::class, 'transactions']);
    Route::post('inventory/transactions', [InventoryController::class, 'mutate']);
    Route::get('inventory/stocktakings', [InventoryController::class, 'stocktakings']);
    Route::post('inventory/stocktakings', [InventoryController::class, 'createStocktaking']);
    Route::post('inventory/stocktakings/{id}/complete', [InventoryController::class, 'completeStocktaking']);
});
