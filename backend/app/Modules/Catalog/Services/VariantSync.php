<?php

namespace App\Modules\Catalog\Services;

use App\Modules\Catalog\Models\Product;
use App\Modules\Inventory\Models\Inventory;
use App\Modules\Inventory\Models\StockTransaction;
use Illuminate\Validation\ValidationException;

/** Makes a product's variants match an edited list. Used when an admin saves a product and when a request is approved. */
class VariantSync
{
    /**
     * Call inside a transaction. A quantity only counts for a new variant: the form or request may be days old, so writing
     * it over an existing one would undo every sale made since. Receipts and corrections (M07) change existing stock.
     */
    public function apply(Product $product, array $variants, int $actorId): void
    {
        $keep = [];
        foreach ($variants as $data) {
            $fields = [
                'sku' => $data['sku'], 'name' => $data['name'] ?? null, 'price' => $data['price'] ?? 0,
                'compare_at_price' => $data['compare_at_price'] ?? null, 'color' => $data['color'] ?? null, 'size' => $data['size'] ?? null,
                'weight_grams' => $data['weight_grams'] ?? null, 'grip_size' => $data['grip_size'] ?? null, 'is_active' => $data['is_active'] ?? true,
            ];
            if (empty($data['id'])) {
                $variant = $product->variants()->create($fields);
                $this->openStock($variant->id, max(0, (int) ($data['quantity'] ?? 0)), $actorId);
            } else {
                // Removed by someone else meanwhile: creating it again would bring it back with no stock.
                $variant = $product->variants()->find($data['id'])
                    ?? throw ValidationException::withMessages(['variants' => "Phân loại {$data['sku']} không còn tồn tại. Tải lại trang rồi thử lại."]);
                $variant->update($fields);
                Inventory::firstOrCreate(['variant_id' => $variant->id], ['quantity' => 0, 'min_stock' => 5]);
            }
            $keep[] = $variant->id;
        }
        if ($keep) {
            $product->variants()->whereNotIn('id', $keep)->delete();
        }
        $product->touch(); // A change of variants alone must also count as a newer version of the product.
    }

    private function openStock(int $variantId, int $quantity, int $actorId): void
    {
        $inventory = Inventory::create(['variant_id' => $variantId, 'quantity' => $quantity, 'min_stock' => 5]);
        if ($quantity > 0) {
            StockTransaction::create([
                'variant_id' => $variantId, 'inventory_id' => $inventory->id, 'type' => 'import', 'quantity' => $quantity,
                'note' => 'Tồn ban đầu', 'performed_by' => $actorId, 'created_at' => now(),
            ]);
        }
    }
}
