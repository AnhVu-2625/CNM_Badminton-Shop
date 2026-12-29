<?php

namespace App\Modules\Inventory\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Authentication\Models\User;
use App\Modules\Inventory\Models\Inventory;
use App\Modules\Inventory\Models\StockTransaction;
use App\Modules\Inventory\Services\StockReceipt;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class InventoryController extends Controller
{
    /** What can still be sold; the same definition as checkout (M04) and the reports (M13). */
    private const SELLABLE = '(inventories.quantity - inventories.reserved_quantity)';

    public function inventory(Request $request): JsonResponse
    {
        $request->validate([
            'q' => 'nullable|string|max:100', 'category' => 'nullable|string|max:255', 'state' => 'nullable|in:low,ok,out',
            'sort' => 'nullable|in:low,name,updated', 'per_page' => 'nullable|integer|min:1|max:50',
        ]);
        $matching = $this->tracked()
            ->when($request->query('q'), fn ($query, $s) => $query->whereHas('variant', fn ($variant) => $variant->where(fn ($w) => $w
                ->whereLike('sku', "%$s%")->orWhereLike('name', "%$s%")->orWhereHas('product', fn ($p) => $p->whereLike('name', "%$s%")))))
            ->when($request->query('category'), fn ($query, $slug) => $query->whereHas('variant.product.category', fn ($c) => $c->where('slug', $slug)));
        // "low" is the older name of the same filter.
        $state = $request->query('state') ?: ($request->query('low') ? 'low' : null);
        $list = $this->inState(clone $matching, $state)->with(['variant.product:id,name,sku,slug,status,thumbnail,category_id', 'variant.product.category:id,name,slug']);
        match ($request->query('sort')) {
            'updated' => $list->orderByDesc('inventories.updated_at'),
            'name' => $list->join('product_variants', 'product_variants.id', '=', 'inventories.variant_id')
                ->join('products', 'products.id', '=', 'product_variants.product_id')->select('inventories.*')->orderBy('products.name'),
            default => $list->orderByRaw(self::SELLABLE),
        };

        return response()->json([
            ...$list->orderBy('inventories.id')->paginate($request->integer('per_page', 20))->toArray(),
            'counts' => $this->counts($matching),
            'summary' => $this->counts($this->tracked()),
            'can_receive' => StockReceipt::allows($request->user()),
        ]);
    }

    /** One variant with its latest movements. */
    public function show(string $id): JsonResponse
    {
        $inventory = Inventory::with(['variant.product:id,name,sku,slug,status,thumbnail,category_id', 'variant.product.category:id,name,slug'])->findOrFail((int) $id);
        $movements = StockTransaction::where('inventory_id', $inventory->id)->orderByDesc('id')->limit(20)->get();
        $people = User::withTrashed()->whereIn('id', $movements->pluck('performed_by')->filter())->pluck('name', 'id');

        return response()->json(['data' => [
            ...$inventory->toArray(),
            'movements' => $movements->map(fn (StockTransaction $move) => [
                'type' => $move->type, 'quantity' => $move->quantity, 'note' => $move->note,
                'at' => $move->created_at, 'actor' => $people[$move->performed_by] ?? null,
            ]),
        ]]);
    }

    public function receive(Request $request, StockReceipt $receipt): JsonResponse
    {
        abort_unless(StockReceipt::allows($request->user()), 403, 'Bạn chưa được cấp quyền nhập kho.');
        $data = $request->validate([
            'items' => 'required|array|min:1|max:50',
            'items.*.variant_id' => 'required|integer|distinct',
            'items.*.quantity' => 'required|integer|min:1|max:10000',
            'note' => 'nullable|string|max:500',
        ], [
            'items.*.quantity.*' => 'Số lượng nhập phải từ 1 đến 10.000.',
            'items.*.variant_id.distinct' => 'Mỗi mã chỉ nhập một dòng.',
        ]);
        $total = $receipt->record($request->user(), $data['items'], $data['note'] ?? null);

        return response()->json(['message' => 'Đã nhập '.$total.' sản phẩm vào kho.'], 201);
    }

    private function tracked(): Builder
    {
        return Inventory::query()->whereHas('variant', fn ($variant) => $variant->whereHas('product'));
    }

    /** "low" matches the warning on the dashboard: products the shop stopped selling do not need restocking. */
    private function inState(Builder $query, ?string $state): Builder
    {
        $low = fn ($q) => $q->whereRaw(self::SELLABLE.' <= inventories.min_stock')->whereHas('variant', fn ($variant) => $variant
            ->where('is_active', true)->whereHas('product', fn ($p) => $p->whereIn('status', ['active', 'out_of_stock'])));

        return match ($state) {
            'low' => $query->where($low),
            'ok' => $query->whereNot($low),
            'out' => $query->whereRaw(self::SELLABLE.' <= 0'),
            default => $query,
        };
    }

    private function counts(Builder $query): array
    {
        return ['all' => (clone $query)->count(), ...collect(['low', 'ok', 'out'])->mapWithKeys(fn ($state) => [$state => $this->inState(clone $query, $state)->count()])->all()];
    }
}
