<?php

namespace App\Modules\UserManagement\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Authentication\Models\User;
use App\Modules\Orders\Models\Order;
use Illuminate\Http\Request;

class PurchaseHistoryController extends Controller
{
    public function index(Request $request, int $id)
    {
        $request->validate(['page' => 'sometimes|integer|min:1', 'per_page' => 'sometimes|integer|min:1|max:50']);
        $user = User::withTrashed()->whereHas('roles', fn ($q) => $q->where('name', 'CUSTOMER'))->findOrFail($id);
        // Use ownership ID only, never match customer_email to avoid disclosing a guest's orders.
        $query = Order::withTrashed()->where('user_id', $user->id);
        $summary = ['orders_count' => (clone $query)->count(),
            'completed_count' => (clone $query)->where('status', 'completed')->count(),
            'completed_total' => (string) ((clone $query)->where('status', 'completed')->sum('total'))];
        $orders = $query->select('id', 'code', 'status', 'payment_status', 'total', 'placed_at', 'created_at', 'deleted_at')
            ->withCount('items')->orderByDesc('id')->paginate($request->integer('per_page', 10));

        return response()->json($orders->toArray() + ['customer' => $user->only('id', 'name', 'email', 'deleted_at'), 'summary' => $summary]);
    }
}
