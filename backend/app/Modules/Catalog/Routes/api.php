<?php

use App\Modules\Catalog\Http\Controllers\AdminBrandController;
use App\Modules\Catalog\Http\Controllers\AdminCategoryController;
use App\Modules\Catalog\Http\Controllers\AdminProductController;
use App\Modules\Catalog\Http\Controllers\AdminProductImageController;
use App\Modules\Catalog\Http\Controllers\CatalogController;
use App\Modules\UserManagement\Http\Middleware\EnsurePermission;
use Illuminate\Support\Facades\Route;

Route::get('categories', [CatalogController::class, 'categories']);

Route::get('brands', [CatalogController::class, 'brands']);

Route::get('products', [CatalogController::class, 'products']);

Route::get('products/{slug}', [CatalogController::class, 'show']);

Route::get('shop-info', [CatalogController::class, 'shopInfo']);

Route::middleware(['auth:sanctum', 'role:ADMIN,EMPLOYEE'])->prefix('admin')->group(function () {
    Route::get('products', [AdminProductController::class, 'index']);
    Route::post('products', [AdminProductController::class, 'store'])->middleware(EnsurePermission::class.':manage_products');
    Route::get('products/{id}', [AdminProductController::class, 'show']);
    Route::match(['put', 'patch'], 'products/{id}', [AdminProductController::class, 'update'])->middleware(EnsurePermission::class.':manage_products');
    Route::delete('products/{id}', [AdminProductController::class, 'destroy'])->middleware(EnsurePermission::class.':manage_products');
});

// Quản lý danh mục, thương hiệu và ảnh sản phẩm chỉ dành cho Admin.
Route::middleware(['auth:sanctum', 'role:ADMIN'])->prefix('admin')->group(function () {
    Route::get('categories', [AdminCategoryController::class, 'index']);
    Route::post('categories', [AdminCategoryController::class, 'store']);
    Route::get('categories/{category}', [AdminCategoryController::class, 'show']);
    Route::match(['put', 'patch'], 'categories/{category}', [AdminCategoryController::class, 'update']);
    Route::delete('categories/{category}', [AdminCategoryController::class, 'destroy']);

    Route::get('brands', [AdminBrandController::class, 'index']);
    Route::post('brands', [AdminBrandController::class, 'store']);
    Route::get('brands/{brand}', [AdminBrandController::class, 'show']);
    Route::match(['put', 'patch'], 'brands/{brand}', [AdminBrandController::class, 'update']);
    Route::delete('brands/{brand}', [AdminBrandController::class, 'destroy']);

    Route::get('products/{product}/images', [AdminProductImageController::class, 'index']);
    Route::post('products/{product}/images', [AdminProductImageController::class, 'store']);
    Route::match(['put', 'patch'], 'products/{product}/images/{image}', [AdminProductImageController::class, 'update']);
    Route::delete('products/{product}/images/{image}', [AdminProductImageController::class, 'destroy']);
});
