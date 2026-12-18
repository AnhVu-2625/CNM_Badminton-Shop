<?php

namespace App\Providers;

use App\Modules\Authentication\Models\User;
use Illuminate\Database\Eloquent\Relations\Relation;
use Illuminate\Support\ServiceProvider;

class ModuleServiceProvider extends ServiceProvider
{
    public function boot(): void
    {
        // Preserve Sanctum tokenable_type values written before the namespace move.
        Relation::morphMap(['App\\Models\\User' => User::class]);
        foreach (glob(app_path('Modules/*'), GLOB_ONLYDIR) ?: [] as $module) {
            $this->loadMigrationsFrom($module.'/Database/Migrations');
            $this->loadViewsFrom($module.'/Resources/views', strtolower(basename($module)));
        }
    }
}
