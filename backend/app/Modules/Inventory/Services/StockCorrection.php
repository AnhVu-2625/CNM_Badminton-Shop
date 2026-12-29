<?php

namespace App\Modules\Inventory\Services;

use App\Modules\Authentication\Models\User;
use App\Modules\Inventory\Models\Inventory;
use App\Modules\Inventory\Models\StockTransaction;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/** Brings the recorded quantity in line with what is really on the shelf. Orders and revenue are not touched. */
class StockCorrection
{
    /**
     * @param  int  $change  units to add, or to take off when negative
     * @param  ?int  $expected  the quantity the person saw; refused when a sale changed it meanwhile
     */
    public function record(User $actor, int $variantId, int $change, ?int $expected, string $note): Inventory
    {
        return DB::transaction(function () use ($actor, $variantId, $change, $expected, $note) {
            $row = Inventory::where('variant_id', $variantId)->whereHas('variant')->lockForUpdate()->first()
                ?? throw ValidationException::withMessages(['variant_id' => 'Mã này không còn trong kho. Tải lại trang rồi thử lại.']);
            if ($expected !== null && $expected !== $row->quantity) {
                throw new HttpResponseException(response()->json([
                    'code' => 'STOCK_CHANGED',
                    'message' => "Số lượng vừa đổi từ {$expected} thành {$row->quantity} do có đơn hoặc phiếu nhập mới. Hãy kiểm tra rồi lưu lại.",
                    'quantity' => $row->quantity,
                ], 409));
            }
            $quantity = $row->quantity + $change;
            if ($quantity < $row->reserved_quantity) {
                throw ValidationException::withMessages(['quantity' => $row->reserved_quantity > 0
                    ? "Đang giữ {$row->reserved_quantity} sản phẩm cho đơn hàng, không thể sửa xuống thấp hơn."
                    : 'Số lượng trong kho không thể nhỏ hơn 0.']);
            }

            $row->update(['quantity' => $quantity, 'updated_by' => $actor->id]);
            StockTransaction::create([
                'variant_id' => $row->variant_id,
                'inventory_id' => $row->id,
                'type' => 'adjust',
                'quantity' => $change,
                'note' => $note,
                'performed_by' => $actor->id,
                'created_at' => now(),
            ]);

            return $row;
        });
    }
}
