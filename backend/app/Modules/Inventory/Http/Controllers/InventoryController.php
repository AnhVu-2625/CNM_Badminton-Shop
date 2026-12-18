<?php

namespace App\Modules\Inventory\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Inventory\Models\Inventory;
use Illuminate\Http\Request;

class InventoryController extends Controller
{
    public function inventory(Request $request)
    {
        $q = Inventory::with(['variant.product:id,name,sku'])->orderBy('quantity');
        if ($request->query('low')) {
            $q->whereColumn('quantity', '<=', 'min_stock');
        }

        return response()->json($q->paginate(20));
    }
}
