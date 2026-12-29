<?php

namespace App\Modules\Inventory\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Inventory\Models\Inventory;
use App\Modules\Inventory\Models\Stocktaking;
use App\Modules\Inventory\Models\StockTransaction;
use App\Modules\Inventory\Services\InventoryService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class InventoryController extends Controller
{
    public function inventory(Request $request)
    {
        $q = Inventory::with(['variant.product:id,name,sku'])->orderBy('quantity');

        if ($request->query('low')) {
            $q->whereColumn('quantity', '<=', 'min_stock');
        }

        if ($search = trim((string) $request->query('q', ''))) {
            $lower = '%'.mb_strtolower($search).'%';
            $q->whereHas('variant', function ($vq) use ($lower) {
                $vq->whereRaw('LOWER(sku) LIKE ?', [$lower])
                    ->orWhereRaw('LOWER(name) LIKE ?', [$lower])
                    ->orWhereHas('product', fn ($pq) => $pq->whereRaw('LOWER(name) LIKE ?', [$lower])->orWhereRaw('LOWER(sku) LIKE ?', [$lower]));
            });
        }

        return response()->json($q->paginate(min((int) $request->query('per_page', 20), 100)));
    }

    public function transactions(Request $request)
    {
        $q = StockTransaction::with([
            'variant.product:id,name,sku',
            'performer:id,name,username',
        ])->orderByDesc('id');

        if ($variantId = $request->query('variant_id')) {
            $q->where('variant_id', (int) $variantId);
        }

        if ($type = $request->query('type')) {
            $q->where('type', $type);
        }

        return response()->json($q->paginate(min((int) $request->query('per_page', 20), 100)));
    }

    public function mutate(Request $request, InventoryService $service)
    {
        $this->ensureInventoryPermission($request);

        $data = $request->validate([
            'variant_id' => 'required|integer|exists:product_variants,id',
            'type' => 'required|in:import,export,adjust',
            'quantity' => 'required|integer|not_in:0',
            'note' => 'required|string|max:500',
        ]);

        $tx = $service->adjust(
            (int) $data['variant_id'],
            $data['type'],
            (int) $data['quantity'],
            $request->user()->id,
            $data['note']
        );

        DB::table('audit_logs')->insert([
            'user_id' => $request->user()->id,
            'action' => 'inventory.'.$data['type'],
            'auditable_type' => Inventory::class,
            'auditable_id' => $tx->inventory_id,
            'old_values' => json_encode(['quantity' => $tx->quantity_before]),
            'new_values' => json_encode(['quantity' => $tx->quantity_after, 'note' => $data['note']]),
            'ip' => $request->ip(),
            'user_agent' => $request->userAgent(),
            'created_at' => now(),
        ]);

        return response()->json([
            'data' => $tx->load(['variant.product:id,name,sku', 'inventory', 'performer:id,name,username']),
            'message' => 'Cập nhật tồn kho thành công.',
        ], 201);
    }

    public function stocktakings(Request $request)
    {
        $q = Stocktaking::with(['items.variant.product:id,name,sku', 'creator:id,name'])->orderByDesc('id');

        return response()->json($q->paginate(min((int) $request->query('per_page', 15), 50)));
    }

    public function createStocktaking(Request $request, InventoryService $service)
    {
        $this->ensureInventoryPermission($request);

        $data = $request->validate([
            'note' => 'nullable|string|max:500',
            'complete_now' => 'sometimes|boolean',
            'items' => 'required|array|min:1',
            'items.*.variant_id' => 'required|integer|exists:product_variants,id|distinct',
            'items.*.counted_qty' => 'required|integer|min:0',
            'items.*.note' => 'nullable|string|max:500',
        ]);

        $stocktaking = $service->createStocktaking(
            $request->user()->id,
            $data['items'],
            $data['note'] ?? null,
            (bool) ($data['complete_now'] ?? false)
        );

        return response()->json([
            'data' => $stocktaking,
            'message' => $stocktaking->status === 'completed'
                ? 'Đã tạo và hoàn tất phiếu kiểm kê.'
                : 'Đã tạo phiếu kiểm kê nháp.',
        ], 201);
    }

    public function completeStocktaking(Request $request, int $id, InventoryService $service)
    {
        $this->ensureInventoryPermission($request);

        $stocktaking = $service->completeStocktaking($id, $request->user()->id);

        return response()->json([
            'data' => $stocktaking,
            'message' => 'Đã hoàn tất đối soát kiểm kê kho.',
        ]);
    }

    private function ensureInventoryPermission(Request $request): void
    {
        $user = $request->user();
        if (! $user) {
            abort(401);
        }

        if ($user->hasRole('ADMIN')) {
            return;
        }

        $hasPerm = $user->roles()
            ->whereHas('permissions', fn ($q) => $q->where('name', 'manage_inventory'))
            ->exists();

        if (! $hasPerm) {
            abort(403, 'Bạn chưa được cấp quyền thao tác nhập/xuất/điều chỉnh kho.');
        }
    }
}
