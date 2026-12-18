<?php

namespace Database\Seeders;

use App\Modules\UserManagement\Database\Seeders\RolePermissionSeeder;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $this->call([
            RolePermissionSeeder::class,
            DemoDataSeeder::class,
        ]);

        foreach (glob(app_path('Modules/*/Database/Seeders/ModuleSeeder.php')) ?: [] as $file) {
            $module = basename(dirname($file, 3));
            $this->call("App\\Modules\\{$module}\\Database\\Seeders\\ModuleSeeder");
        }
    }
}
