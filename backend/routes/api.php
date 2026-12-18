<?php

use Illuminate\Support\Facades\Route;

// Integration boundary: feature owners edit their module Routes/api.php.
Route::prefix('v1')->group(function () {
    foreach (glob(app_path('Modules/*/Routes/api.php')) ?: [] as $moduleRoutes) {
        require $moduleRoutes;
    }
});
