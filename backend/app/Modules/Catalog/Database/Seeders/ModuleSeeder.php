<?php

namespace App\Modules\Catalog\Database\Seeders;

use Illuminate\Database\Seeder;

class ModuleSeeder extends Seeder
{
    public function run(): void
    {
        // Tests of several modules rely on the small, fixed price list of DemoDataSeeder.
        if (! app()->runningUnitTests()) {
            $this->call(RealCatalogSeeder::class);
        }
    }
}
