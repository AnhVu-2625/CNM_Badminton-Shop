<?php

namespace App\Modules\Inventory\Services;

use App\Modules\Authentication\Models\User;
use App\Modules\Inventory\Models\Inventory;
use App\Modules\Inventory\Models\StockTransaction;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/** Goods arriving at the shop. Every change of stock has a line in the ledger. */
class StockReceipt
{
    public const PERMISSION = 'manage_inventory';

    public static function allows(User $user): bool
    {
        return $user->status === 'active' && ($user->hasRole('ADMIN') || ($user->hasRole('EMPLOYEE')
            && $user->roles()->whereHas('permissions', fn ($query) => $query->where('name', self::PERMISSION))->exists()));
    }

    /**
     * @param  list<array{variant_id: int, quantity: int}>  $items
     * @return int units received
     */
    public function record(User $actor, array $items, ?string $note): int
    {
        return DB::transaction(function () use ($actor, $items, $note) {
            $wanted = collect($items)->mapWithKeys(fn ($item) => [(int) $item['variant_id'] => (int) $item['quantity']]);
            // Same lock order as checkout, so a receipt and a sale cannot block each other.
            $rows = Inventory::whereIn('variant_id', $wanted->keys())->whereHas('variant')->orderBy('id')->lockForUpdate()->get();
            if ($rows->count() !== $wanted->count()) {
                throw ValidationException::withMessages(['items' => 'Có mã không còn trong kho. Tải lại trang rồi thử lại.']);
            }
            foreach ($rows as $row) {
                $quantity = $wanted[$row->variant_id];
                $row->update(['quantity' => $row->quantity + $quantity, 'updated_by' => $actor->id]);
                StockTransaction::create([
                    'variant_id' => $row->variant_id, 'inventory_id' => $row->id, 'type' => 'import', 'quantity' => $quantity,
                    'note' => $note, 'performed_by' => $actor->id, 'created_at' => now(),
                ]);
            }

            return $wanted->sum();
        });
    }
}
