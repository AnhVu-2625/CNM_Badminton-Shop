<?php

namespace App\Modules\Inventory\Services;

use App\Modules\Inventory\Models\Inventory;
use App\Modules\Inventory\Models\Stocktaking;
use App\Modules\Inventory\Models\StocktakingItem;
use App\Modules\Inventory\Models\StockTransaction;
use App\Modules\Orders\Models\Order;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class InventoryService
{
    private function materials(Order $order): Collection
    {
        $materials = collect();
        foreach ($order->items()->whereNotNull('variant_id')->get() as $item) {
            $materials->push(['variant_id' => $item->variant_id, 'sku' => $item->sku, 'quantity' => $item->quantity]);
            if ($item->stringing) {
                $materials->push(['variant_id' => $item->stringing['variant_id'], 'sku' => $item->stringing['sku'], 'quantity' => $item->quantity]);
            }
        }

        return $materials->groupBy('variant_id')->map(fn ($rows, $variantId) => (object) [
            'variant_id' => $variantId, 'sku' => $rows->first()['sku'], 'quantity' => $rows->sum('quantity'),
        ])->sortKeys()->values();
    }

    /**
     * Manual import / export / adjustment on a variant's inventory with before/after audit trail.
     */
    public function adjust(
        int $variantId,
        string $type,
        int $quantity,
        int $actorId,
        string $note,
        ?string $referenceType = null,
        ?int $referenceId = null
    ): StockTransaction {
        if (! in_array($type, ['import', 'export', 'adjust'], true)) {
            throw ValidationException::withMessages(['type' => ['Loại giao dịch kho không hợp lệ.']]);
        }

        if ($quantity === 0 || (in_array($type, ['import', 'export'], true) && $quantity < 1)) {
            throw ValidationException::withMessages(['quantity' => ['Số lượng giao dịch phải lớn hơn 0.']]);
        }

        $delta = match ($type) {
            'import' => $quantity,
            'export' => -$quantity,
            'adjust' => $quantity,
        };

        return DB::transaction(function () use ($variantId, $type, $delta, $actorId, $note, $referenceType, $referenceId) {
            $inventory = Inventory::where('variant_id', $variantId)->lockForUpdate()->first();
            if (! $inventory) {
                if ($delta < 0) {
                    throw ValidationException::withMessages(['quantity' => ['Biến thể chưa có bản ghi tồn kho để trừ.']]);
                }
                $inventory = Inventory::create([
                    'variant_id' => $variantId,
                    'quantity' => 0,
                    'reserved_quantity' => 0,
                    'min_stock' => 5,
                    'updated_by' => $actorId,
                ]);
                $inventory = Inventory::whereKey($inventory->id)->lockForUpdate()->firstOrFail();
            }

            $before = (int) $inventory->quantity;
            $after = $before + $delta;

            if ($after < 0) {
                throw ValidationException::withMessages([
                    'quantity' => ["Không thể thực hiện vì tồn kho sẽ bị âm (hiện có {$before})."],
                ]);
            }

            if ($after < (int) $inventory->reserved_quantity) {
                throw ValidationException::withMessages([
                    'quantity' => ["Tồn kho sau điều chỉnh ({$after}) không được nhỏ hơn số lượng đang giữ ({$inventory->reserved_quantity})."],
                ]);
            }

            $inventory->update([
                'quantity' => $after,
                'updated_by' => $actorId,
            ]);

            return StockTransaction::create([
                'variant_id' => $variantId,
                'inventory_id' => $inventory->id,
                'type' => $type,
                'quantity' => $delta,
                'quantity_before' => $before,
                'quantity_after' => $after,
                'reference_type' => $referenceType,
                'reference_id' => $referenceId,
                'note' => $note,
                'performed_by' => $actorId,
                'created_at' => now(),
            ]);
        });
    }

    /**
     * Deduct inventory immediately when an order is created/confirmed (idempotent per order).
     */
    public function deductForOrder(Order $order, ?int $actorId = null): bool
    {
        return DB::transaction(function () use ($order, $actorId) {
            $alreadyDeducted = StockTransaction::where('reference_type', 'order')
                ->where('reference_id', $order->id)
                ->where('type', 'sale')
                ->lockForUpdate()
                ->exists();

            if ($alreadyDeducted) {
                return false;
            }

            $items = $this->materials($order);
            foreach ($items as $item) {
                $qty = (int) $item->quantity;
                if ($qty <= 0) {
                    continue;
                }

                $inventory = Inventory::where('variant_id', $item->variant_id)->lockForUpdate()->first();
                if (! $inventory || $inventory->availableQuantity() < $qty) {
                    $available = $inventory ? $inventory->availableQuantity() : 0;
                    throw ValidationException::withMessages([
                        'items' => ["Biến thể {$item->sku} không đủ tồn kho (còn {$available}, cần {$qty})."],
                    ]);
                }

                $before = (int) $inventory->quantity;
                $after = $before - $qty;

                $inventory->update([
                    'quantity' => $after,
                    'updated_by' => $actorId ?? $order->user_id,
                ]);

                StockTransaction::create([
                    'variant_id' => $item->variant_id,
                    'inventory_id' => $inventory->id,
                    'type' => 'sale',
                    'quantity' => -$qty,
                    'quantity_before' => $before,
                    'quantity_after' => $after,
                    'reference_type' => 'order',
                    'reference_id' => $order->id,
                    'note' => "Trừ tồn kho cho đơn {$order->code}",
                    'performed_by' => $actorId ?? $order->user_id,
                    'created_at' => now(),
                ]);
            }

            return true;
        });
    }

    /**
     * Reserve inventory for a pending online payment (e.g. Stripe) idempotently.
     */
    public function reserveForOrder(Order $order, ?int $actorId = null): bool
    {
        return DB::transaction(function () use ($order, $actorId) {
            $already = StockTransaction::where('reference_type', 'order_reserve')
                ->where('reference_id', $order->id)
                ->where('type', 'reserve')
                ->lockForUpdate()
                ->exists();

            if ($already) {
                return false;
            }

            $items = $this->materials($order);
            foreach ($items as $item) {
                $qty = (int) $item->quantity;
                if ($qty <= 0) {
                    continue;
                }

                $inventory = Inventory::where('variant_id', $item->variant_id)->lockForUpdate()->first();
                if (! $inventory || $inventory->availableQuantity() < $qty) {
                    $available = $inventory ? $inventory->availableQuantity() : 0;
                    throw ValidationException::withMessages([
                        'items' => ["Biến thể {$item->sku} không đủ tồn kho khả dụng (còn {$available}, cần {$qty})."],
                    ]);
                }

                $before = (int) $inventory->reserved_quantity;
                $after = $before + $qty;

                $inventory->update([
                    'reserved_quantity' => $after,
                    'updated_by' => $actorId ?? $order->user_id,
                ]);

                StockTransaction::create([
                    'variant_id' => $item->variant_id,
                    'inventory_id' => $inventory->id,
                    'type' => 'reserve',
                    'quantity' => $qty,
                    'quantity_before' => $before,
                    'quantity_after' => $after,
                    'reference_type' => 'order_reserve',
                    'reference_id' => $order->id,
                    'note' => "Giữ tồn chờ thanh toán đơn {$order->code}",
                    'performed_by' => $actorId ?? $order->user_id,
                    'created_at' => now(),
                ]);
            }

            return true;
        });
    }

    /**
     * Commit previously reserved stock (or deduct directly if unreserved) once payment succeeds.
     */
    public function commitReservedForOrder(Order $order, ?int $actorId = null): bool
    {
        return DB::transaction(function () use ($order, $actorId) {
            $alreadySold = StockTransaction::where('reference_type', 'order')
                ->where('reference_id', $order->id)
                ->where('type', 'sale')
                ->lockForUpdate()
                ->exists();

            if ($alreadySold) {
                return false;
            }

            $wasReserved = StockTransaction::where('reference_type', 'order_reserve')
                ->where('reference_id', $order->id)
                ->where('type', 'reserve')
                ->lockForUpdate()
                ->exists();

            if (! $wasReserved) {
                return $this->deductForOrder($order, $actorId);
            }

            $items = $this->materials($order);
            foreach ($items as $item) {
                $qty = (int) $item->quantity;
                if ($qty <= 0) {
                    continue;
                }

                $inventory = Inventory::where('variant_id', $item->variant_id)->lockForUpdate()->firstOrFail();
                if ($inventory->quantity < $qty) {
                    throw ValidationException::withMessages([
                        'items' => ["Tồn kho biến thể {$item->sku} không đủ để hoàn tất đơn."],
                    ]);
                }

                $before = (int) $inventory->quantity;
                $after = $before - $qty;
                $nextReserved = max(0, (int) $inventory->reserved_quantity - $qty);

                $inventory->update([
                    'quantity' => $after,
                    'reserved_quantity' => $nextReserved,
                    'updated_by' => $actorId ?? $order->user_id,
                ]);

                StockTransaction::create([
                    'variant_id' => $item->variant_id,
                    'inventory_id' => $inventory->id,
                    'type' => 'sale',
                    'quantity' => -$qty,
                    'quantity_before' => $before,
                    'quantity_after' => $after,
                    'reference_type' => 'order',
                    'reference_id' => $order->id,
                    'note' => "Xuất kho sau thanh toán đơn {$order->code}",
                    'performed_by' => $actorId ?? $order->user_id,
                    'created_at' => now(),
                ]);
            }

            return true;
        });
    }

    /**
     * Release reserved or return deducted stock when an order is cancelled/expired (idempotent).
     */
    public function releaseForOrder(Order $order, ?int $actorId = null, string $reason = 'Hủy đơn hàng'): bool
    {
        return DB::transaction(function () use ($order, $actorId, $reason) {
            $alreadyReturned = StockTransaction::where('reference_type', 'order_cancel')
                ->where('reference_id', $order->id)
                ->where('type', 'return')
                ->lockForUpdate()
                ->exists();

            $alreadyReleased = StockTransaction::where('reference_type', 'order_release')
                ->where('reference_id', $order->id)
                ->where('type', 'release')
                ->lockForUpdate()
                ->exists();

            if ($alreadyReturned || $alreadyReleased) {
                return false;
            }

            $hadSale = StockTransaction::where('reference_type', 'order')
                ->where('reference_id', $order->id)
                ->where('type', 'sale')
                ->lockForUpdate()
                ->exists();

            $hadReserve = StockTransaction::where('reference_type', 'order_reserve')
                ->where('reference_id', $order->id)
                ->where('type', 'reserve')
                ->lockForUpdate()
                ->exists();

            if (! $hadSale && ! $hadReserve) {
                return false;
            }

            $items = $this->materials($order);
            foreach ($items as $item) {
                $qty = (int) $item->quantity;
                if ($qty <= 0) {
                    continue;
                }

                $inventory = Inventory::where('variant_id', $item->variant_id)->lockForUpdate()->first();
                if (! $inventory) {
                    continue;
                }

                if ($hadSale) {
                    $before = (int) $inventory->quantity;
                    $after = $before + $qty;

                    $inventory->update([
                        'quantity' => $after,
                        'updated_by' => $actorId ?? $order->user_id,
                    ]);

                    StockTransaction::create([
                        'variant_id' => $item->variant_id,
                        'inventory_id' => $inventory->id,
                        'type' => 'return',
                        'quantity' => $qty,
                        'quantity_before' => $before,
                        'quantity_after' => $after,
                        'reference_type' => 'order_cancel',
                        'reference_id' => $order->id,
                        'note' => "{$reason} ({$order->code})",
                        'performed_by' => $actorId ?? $order->user_id,
                        'created_at' => now(),
                    ]);
                } elseif ($hadReserve) {
                    $before = (int) $inventory->reserved_quantity;
                    $after = max(0, $before - $qty);

                    $inventory->update([
                        'reserved_quantity' => $after,
                        'updated_by' => $actorId ?? $order->user_id,
                    ]);

                    StockTransaction::create([
                        'variant_id' => $item->variant_id,
                        'inventory_id' => $inventory->id,
                        'type' => 'release',
                        'quantity' => -$qty,
                        'quantity_before' => $before,
                        'quantity_after' => $after,
                        'reference_type' => 'order_release',
                        'reference_id' => $order->id,
                        'note' => "{$reason} ({$order->code})",
                        'performed_by' => $actorId ?? $order->user_id,
                        'created_at' => now(),
                    ]);
                }
            }

            return true;
        });
    }

    /**
     * Create a stocktaking sheet and optionally complete it right away.
     *
     * @param  array<int, array{variant_id: int, counted_qty: int, note?: ?string}>  $items
     */
    public function createStocktaking(int $actorId, array $items, ?string $note = null, bool $completeNow = false): Stocktaking
    {
        return DB::transaction(function () use ($actorId, $items, $note, $completeNow) {
            $stocktaking = Stocktaking::create([
                'code' => 'STK-'.now()->format('Ymd').'-'.Str::upper(Str::random(5)),
                'status' => 'draft',
                'note' => $note,
                'created_by' => $actorId,
            ]);

            $sorted = collect($items)->sortBy('variant_id')->values();
            foreach ($sorted as $row) {
                $inventory = Inventory::where('variant_id', (int) $row['variant_id'])->lockForUpdate()->firstOrFail();
                $systemQty = (int) $inventory->quantity;
                $countedQty = (int) $row['counted_qty'];
                if ($countedQty < 0) {
                    throw ValidationException::withMessages(['items' => ['Số lượng kiểm đếm không được âm.']]);
                }

                StocktakingItem::create([
                    'stocktaking_id' => $stocktaking->id,
                    'variant_id' => $inventory->variant_id,
                    'system_qty' => $systemQty,
                    'counted_qty' => $countedQty,
                    'difference' => $countedQty - $systemQty,
                    'note' => $row['note'] ?? null,
                ]);
            }

            if ($completeNow) {
                return $this->completeStocktaking($stocktaking->id, $actorId);
            }

            return $stocktaking->load(['items.variant.product:id,name,sku', 'creator:id,name']);
        });
    }

    public function completeStocktaking(int $stocktakingId, int $actorId): Stocktaking
    {
        return DB::transaction(function () use ($stocktakingId, $actorId) {
            $stocktaking = Stocktaking::with('items')->lockForUpdate()->findOrFail($stocktakingId);
            if ($stocktaking->status === 'completed') {
                throw ValidationException::withMessages(['status' => ['Phiếu kiểm kê đã được hoàn tất trước đó.']]);
            }

            foreach ($stocktaking->items->sortBy('variant_id') as $item) {
                $inventory = Inventory::where('variant_id', $item->variant_id)->lockForUpdate()->firstOrFail();
                $before = (int) $inventory->quantity;
                $after = (int) $item->counted_qty;

                if ($after < (int) $inventory->reserved_quantity) {
                    throw ValidationException::withMessages([
                        'items' => ["Số lượng kiểm kê ({$after}) nhỏ hơn lượng đang giữ ({$inventory->reserved_quantity})."],
                    ]);
                }

                $diff = $after - $before;
                $item->update([
                    'system_qty' => $before,
                    'difference' => $diff,
                ]);

                $inventory->update([
                    'quantity' => $after,
                    'updated_by' => $actorId,
                ]);

                StockTransaction::create([
                    'variant_id' => $item->variant_id,
                    'inventory_id' => $inventory->id,
                    'type' => 'stocktake',
                    'quantity' => $diff,
                    'quantity_before' => $before,
                    'quantity_after' => $after,
                    'reference_type' => 'stocktaking',
                    'reference_id' => $stocktaking->id,
                    'note' => $item->note ?: ($stocktaking->note ?: "Kiểm kê kho {$stocktaking->code}"),
                    'performed_by' => $actorId,
                    'created_at' => now(),
                ]);
            }

            $stocktaking->update([
                'status' => 'completed',
                'completed_at' => now(),
            ]);

            return $stocktaking->fresh(['items.variant.product:id,name,sku', 'creator:id,name']);
        });
    }
}
