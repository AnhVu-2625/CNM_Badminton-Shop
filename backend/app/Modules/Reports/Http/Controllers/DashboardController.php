<?php

namespace App\Modules\Reports\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Orders\Services\OrderAccess;
use App\Modules\Orders\Services\UnpaidOrders;
use App\Modules\Reports\Services\DashboardReport;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DashboardController extends Controller
{
    public function stats(Request $request, DashboardReport $dashboard, OrderAccess $access, UnpaidOrders $unpaid): JsonResponse
    {
        $user = $request->user();
        $access->requireActive($user);
        $unpaid->expire();

        return response()->json(['data' => $user->hasRole('ADMIN') ? $dashboard->forAdmin() : $dashboard->forStaff($user)]);
    }
}
