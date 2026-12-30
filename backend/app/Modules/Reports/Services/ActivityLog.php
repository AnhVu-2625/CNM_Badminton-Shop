<?php

namespace App\Modules\Reports\Services;

use App\Modules\Authentication\Models\User;
use App\Modules\Inventory\Models\StockTransaction;
use App\Modules\Orders\Models\Order;
use App\Modules\Orders\Models\OrderHistory;
use App\Modules\ProductApprovals\Models\ProductApprovalRequest;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;

/** What just happened in the shop, newest first, read from the records each module already keeps. */
class ActivityLog
{
    private const LIMIT = 8;

    /** Sales and returns are already told by their order. */
    private const STOCK_WORK = ['import', 'export', 'adjust', 'stocktake'];

    /**
     * @param  ?Builder  $orders  the orders this person may see, null for none
     * @return list<array{type: string, action: string, at: mixed, actor: ?string, order: ?array, subject: ?string, quantity: ?int, note: ?string}>
     */
    public function latest(?Builder $orders, bool $stock, bool $approvals): array
    {
        return collect()
            ->concat($orders ? $this->placed(clone $orders) : [])
            ->concat($orders ? $this->handled(clone $orders) : [])
            ->concat($stock ? $this->stock() : [])
            ->concat($approvals ? $this->approvals() : [])
            ->sortByDesc(fn (array $entry) => $entry['at']->getTimestamp())->take(self::LIMIT)->values()->all();
    }

    private function placed(Builder $orders): Collection
    {
        // Counter sales have a history entry that names the seller.
        return $orders->where('source', 'online')->orderByDesc('id')->limit(self::LIMIT)->get()
            ->map(fn (Order $order) => $this->entry(
                'order', 'placed', $order->placed_at ?? $order->created_at, $order->customer_name, $order,
            ));
    }

    private function handled(Builder $orders): Collection
    {
        $histories = OrderHistory::whereIn('order_id', $orders->select('id'))->with('actor:id,name,deleted_at')
            ->orderByDesc('id')->limit(self::LIMIT)->get();
        $orderOf = Order::findMany($histories->pluck('order_id'))->keyBy('id');

        return $histories->map(fn (OrderHistory $history) => $this->entry(
            'order', $history->action, $history->created_at, $history->actor?->name,
            $orderOf[$history->order_id], note: $history->note,
        ))->toBase();
    }

    private function stock(): Collection
    {
        $moves = StockTransaction::whereIn('type', self::STOCK_WORK)
            ->with([
                'variant' => fn ($variant) => $variant->withTrashed(),
                'variant.product' => fn ($product) => $product->withTrashed(),
            ])
            ->orderByDesc('created_at')->orderByDesc('id')->limit(self::LIMIT)->get();
        $names = User::withTrashed()->whereIn('id', $moves->pluck('performed_by')->filter())->pluck('name', 'id');

        return $moves->map(fn (StockTransaction $move) => $this->entry(
            'stock', $move->type, $move->created_at, $names[$move->performed_by] ?? null,
            subject: collect([$move->variant?->product?->name, $move->variant?->name])->filter()->implode(', '),
            quantity: $move->quantity,
            note: $move->note,
        ))->toBase();
    }

    private function approvals(): Collection
    {
        return ProductApprovalRequest::with(['product:id,name', 'submitter:id,name', 'reviewer:id,name'])
            ->whereNotNull('submitted_at')->orderByRaw('coalesce(reviewed_at, submitted_at) desc')->limit(self::LIMIT)->get()
            ->map(function (ProductApprovalRequest $request) {
                $reviewed = $request->reviewed_at !== null;

                return $this->entry(
                    'approval', $reviewed ? $request->status : 'submitted', $request->reviewed_at ?? $request->submitted_at,
                    ($reviewed ? $request->reviewer : $request->submitter)?->name,
                    subject: $request->product?->name ?? $request->proposed_data['name'] ?? 'Sản phẩm mới',
                );
            })->toBase();
    }

    private function entry(
        string $type,
        string $action,
        mixed $at,
        ?string $actor,
        ?Order $order = null,
        ?string $subject = null,
        ?int $quantity = null,
        ?string $note = null,
    ): array {
        return [
            'type' => $type,
            'action' => $action,
            'at' => $at,
            'actor' => $actor,
            'order' => $order?->only(['id', 'code']),
            'subject' => $subject,
            'quantity' => $quantity,
            'note' => $note,
        ];
    }
}
