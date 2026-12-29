<?php

namespace App\Modules\Reports\Services;

use App\Modules\Inventory\Models\Inventory;
use App\Modules\Inventory\Models\StockTransaction;
use Illuminate\Database\Query\Builder;

/** Stock is always the current figure. Only the "in" and "out" movements follow the chosen period. */
class StockReport
{
    /** Same definition of available stock as checkout (M04). */
    private const SELLABLE = '(inventories.quantity - inventories.reserved_quantity)';

    public function lowCount(): int
    {
        return $this->onlyLow($this->items())->count();
    }

    /** @return list<array{sku: string, product: string, variant: ?string, thumbnail: ?string, category: ?string, sellable: int, min_stock: int}> */
    public function lowest(int $limit = 5): array
    {
        return $this->onlyLow($this->items())->leftJoin('categories', 'categories.id', '=', 'products.category_id')
            ->selectRaw($this->columns().', products.thumbnail, categories.slug as category')
            ->orderByRaw(self::SELLABLE)->orderBy('inventories.id')->limit($limit)->get()
            ->map(fn ($row) => [
                'sku' => $row->sku, 'product' => $row->product, 'variant' => $row->variant,
                'thumbnail' => $row->thumbnail, 'category' => $row->category,
                'sellable' => (int) $row->sellable, 'min_stock' => (int) $row->min_stock,
            ])->all();
    }

    /**
     * @param  list<int>  $productIds
     * @return array<int, array{sellable: int, variants: int, low: int}> by product; "low" counts the variants that need restocking
     */
    public function ofProducts(array $productIds): array
    {
        $items = fn () => $this->items()->whereIn('products.id', $productIds)->groupBy('products.id');
        $low = $this->onlyLow($items())->selectRaw('products.id, count(*) as amount')->pluck('amount', 'id');

        return $items()->selectRaw('products.id, sum('.self::SELLABLE.') as sellable, count(*) as variants')->get()
            ->mapWithKeys(fn ($row) => [(int) $row->id => [
                'sellable' => (int) $row->sellable, 'variants' => (int) $row->variants, 'low' => (int) ($low[$row->id] ?? 0),
            ]])->all();
    }

    public function withMovements(ReportPeriod $period, bool $onlyLow = false): Builder
    {
        [$start, $end] = $period->bounds();
        // Reserving and releasing do not change the quantity on the shelf.
        $moved = StockTransaction::query()->toBase()->whereNotIn('type', ['reserve', 'release'])
            ->where('created_at', '>=', $start)->where('created_at', '<', $end)->groupBy('variant_id')
            ->selectRaw('variant_id')
            ->selectRaw('sum(case when quantity > 0 then quantity else 0 end) as moved_in')
            ->selectRaw('sum(case when quantity < 0 then -quantity else 0 end) as moved_out');
        $items = $onlyLow ? $this->onlyLow($this->items()) : $this->items();

        return $items
            ->leftJoinSub($moved, 'moved', 'moved.variant_id', '=', 'inventories.variant_id')
            ->selectRaw($this->columns().', coalesce(moved.moved_in, 0) as moved_in, coalesce(moved.moved_out, 0) as moved_out')
            ->orderByRaw(self::SELLABLE)->orderBy('inventories.id');
    }

    public function row(object $row): array
    {
        $selling = (bool) $row->is_active && in_array($row->product_status, ['active', 'out_of_stock']);

        return [
            'sku' => $row->sku,
            'product' => $row->product,
            'variant' => $row->variant,
            'selling' => $selling,
            'quantity' => (int) $row->quantity,
            'reserved' => (int) $row->reserved_quantity,
            'sellable' => (int) $row->sellable,
            'min_stock' => (int) $row->min_stock,
            'low' => $selling && $row->sellable <= $row->min_stock,
            'moved_in' => (int) $row->moved_in,
            'moved_out' => (int) $row->moved_out,
        ];
    }

    private function items(): Builder
    {
        return Inventory::query()->toBase()
            ->join('product_variants', 'product_variants.id', '=', 'inventories.variant_id')->whereNull('product_variants.deleted_at')
            ->join('products', 'products.id', '=', 'product_variants.product_id')->whereNull('products.deleted_at');
    }

    /** Products the shop has stopped selling do not need restocking. */
    private function onlyLow(Builder $items): Builder
    {
        return $items->where('product_variants.is_active', true)->whereIn('products.status', ['active', 'out_of_stock'])
            ->whereRaw(self::SELLABLE.' <= inventories.min_stock');
    }

    private function columns(): string
    {
        return implode(', ', [
            'product_variants.sku',
            'products.name as product',
            'product_variants.name as variant',
            'product_variants.is_active',
            'products.status as product_status',
            'inventories.quantity',
            'inventories.reserved_quantity',
            'inventories.min_stock',
            self::SELLABLE.' as sellable',
        ]);
    }
}
