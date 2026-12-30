<?php

namespace App\Modules\Catalog\Database\Seeders;

/** Adds catalog references without inventing sellable warehouse stock. */
class ProductionCatalogSeeder extends ExpandedCatalogSeeder
{
    protected function initialQuantity(string $sku): int
    {
        return 0;
    }
}
