<?php

namespace App\Modules\Reports\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Authentication\Models\User;
use App\Modules\Catalog\Models\Product;
use App\Modules\Inventory\Models\Inventory;
use App\Modules\Orders\Models\Order;
use App\Modules\Orders\Models\OrderItem;
use App\Modules\ProductApprovals\Models\ProductApprovalRequest;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    public function stats(Request $request)
    {
        $from = $request->query('from');
        $to = $request->query('to');
        $ordersQ = Order::query();
        if ($from) {
            $ordersQ->whereDate('created_at', '>=', $from);
        }
        if ($to) {
            $ordersQ->whereDate('created_at', '<=', $to);
        }

        $revenue = (clone $ordersQ)->where('payment_status', 'paid')->sum('total');
        $totalOrders = (clone $ordersQ)->count();
        $pendingOrders = (clone $ordersQ)->where('status', 'pending')->count();
        $totalProducts = Product::count();
        $lowStock = Inventory::whereColumn('quantity', '<=', 'min_stock')->count();
        $totalCustomers = User::whereHas('roles', fn ($q) => $q->where('name', 'CUSTOMER'))->count();

        $recentOrders = Order::with('items')->orderByDesc('id')->limit(8)->get();
        $pendingApprovals = ProductApprovalRequest::with(['product:id,name', 'submitter:id,name'])->where('status', 'pending')->orderByDesc('id')->limit(8)->get();

        $revenueByDay = Order::select(DB::raw('date(created_at) as day'), DB::raw('SUM(total) as revenue'))
            ->where('payment_status', 'paid')->when($from, fn ($q) => $q->whereDate('created_at', '>=', $from))->when($to, fn ($q) => $q->whereDate('created_at', '<=', $to))
            ->groupBy('day')->orderBy('day')->limit(30)->get();

        $topProducts = OrderItem::select('product_name', DB::raw('SUM(quantity) as qty'), DB::raw('SUM(line_total) as revenue'))
            ->groupBy('product_name')->orderByDesc('qty')->limit(5)->get();

        return response()->json(['data' => compact('revenue', 'totalOrders', 'pendingOrders', 'totalProducts', 'lowStock', 'totalCustomers', 'recentOrders', 'pendingApprovals', 'revenueByDay', 'topProducts')]);
    }
}
