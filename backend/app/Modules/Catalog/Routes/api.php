<?php

use App\Modules\Catalog\Http\Controllers\AdminProductController;
use App\Modules\Catalog\Http\Controllers\CatalogController;
use Illuminate\Support\Facades\Route;

Route::get('categories', [CatalogController::class, 'categories']);

Route::get('brands', [CatalogController::class, 'brands']);

Route::get('products', [CatalogController::class, 'products']);

Route::get('products/{slug}', [CatalogController::class, 'show']);

Route::middleware(['auth:sanctum', 'role:ADMIN,EMPLOYEE'])->prefix('admin')->group(function () {
    Route::get('products', [AdminProductController::class, 'index']);
    Route::post('products', [AdminProductController::class, 'store']);
    Route::get('products/{id}', [AdminProductController::class, 'show']);
    Route::put('products/{id}', [AdminProductController::class, 'update']);
    Route::delete('products/{id}', [AdminProductController::class, 'destroy']);
});
