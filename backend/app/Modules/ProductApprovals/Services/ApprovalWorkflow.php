<?php

namespace App\Modules\ProductApprovals\Services;

use App\Modules\Authentication\Models\User;
use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Services\ProductEditor;
use App\Modules\Catalog\Services\ProductImageService;
use App\Modules\Orders\Models\OrderItem;
use App\Modules\ProductApprovals\Models\ProductApprovalRequest;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class ApprovalWorkflow
{
    public function __construct(private ProductEditor $editor, private ProductImageService $images) {}

    public function submit(User $actor, string $type, array $proposal, ?int $productId = null, ?string $reason = null): ProductApprovalRequest
    {
        abort_unless($actor->status === 'active' && ($actor->hasRole('ADMIN') || $actor->hasPermission('manage_products')), 403, 'Bạn chưa được cấp quyền đề xuất sản phẩm.');

        return DB::transaction(function () use ($actor, $type, $proposal, $productId, $reason) {
            $product = $type === 'create' ? null : Product::lockForUpdate()->findOrFail($productId);
            $data = $type === 'delete' ? ['status' => 'inactive'] : $this->editor->validate($proposal, $type === 'update', $product?->id);
            if ($type === 'update' && $data === []) {
                throw ValidationException::withMessages(['proposed_data' => 'Nhập ít nhất một nội dung cần thay đổi.']);
            }
            $request = ProductApprovalRequest::create([
                'product_id' => $product?->id, 'submitted_by' => $actor->id, 'type' => $type, 'status' => 'pending',
                'old_data' => $product ? $this->snapshot($product) : null,
                'proposed_data' => $data, 'reason' => $reason, 'submitted_at' => now(),
            ]);
            $request->histories()->create(['action' => 'submitted', 'actor_id' => $actor->id, 'payload' => $data, 'note' => $reason]);

            return $request;
        }, 3);
    }

    public function decide(int $id, User $actor, string $action, ?string $note): ProductApprovalRequest
    {
        abort_unless($actor->status === 'active' && $actor->hasRole('ADMIN'), 403, 'Chỉ Admin được quyết định yêu cầu.');

        return DB::transaction(function () use ($id, $actor, $action, $note) {
            $request = ProductApprovalRequest::lockForUpdate()->findOrFail($id);
            $this->pending($request);
            if ($action === 'approved') {
                $this->apply($request, $actor);
            }
            $request->update(['status' => $action, 'reviewed_by' => $actor->id, 'reviewed_at' => now()]);
            $request->histories()->create(['action' => $action, 'actor_id' => $actor->id, 'note' => $note]);

            return $request->fresh(['product', 'submitter:id,name', 'reviewer:id,name', 'histories.actor:id,name']);
        }, 3);
    }

    public function cancel(int $id, User $actor): ProductApprovalRequest
    {
        return DB::transaction(function () use ($id, $actor) {
            $request = ProductApprovalRequest::lockForUpdate()->findOrFail($id);
            abort_unless($actor->hasRole('ADMIN') || $request->submitted_by === $actor->id, 403);
            $this->pending($request);
            $request->update(['status' => 'cancelled']);
            $request->histories()->create(['action' => 'cancelled', 'actor_id' => $actor->id]);

            return $request->fresh();
        }, 3);
    }

    private function pending(ProductApprovalRequest $request): void
    {
        abort_unless($request->status === 'pending', 422, 'Yêu cầu đã được xử lý hoặc hủy.');
    }

    private function apply(ProductApprovalRequest $request, User $actor): void
    {
        $product = $request->type === 'create' ? null : Product::lockForUpdate()->findOrFail($request->product_id);
        if ($product && $request->old_data) {
            $before = $request->old_data;
            $current = $this->snapshot($product);
            // Warehouse receipts do not invalidate a product proposal; business data changes do.
            foreach (['name', 'sku', 'slug', 'base_price', 'category_id', 'brand_id', 'status', 'description', 'short_description', 'specs', 'is_featured', 'thumbnail', 'variants', 'images'] as $field) {
                if (array_key_exists($field, $before) && $this->canonical($before[$field]) !== $this->canonical($current[$field] ?? null)) {
                    abort(409, 'Sản phẩm đã thay đổi kể từ lúc gửi yêu cầu. Hãy từ chối và tạo đề xuất mới.');
                }
            }
        }
        $data = $request->type === 'delete' ? [] : $this->editor->validate($request->proposed_data ?? [], $product !== null, $product?->id);
        if ($request->type === 'delete') {
            $product->update(['status' => 'inactive', 'approved_by' => $actor->id]);
            if (! OrderItem::where('product_id', $product->id)->exists()) {
                $product->delete();
            }

            return;
        }
        $fields = $this->editor->fields($data, $product);
        $fields['approved_by'] = $actor->id;
        if ($product) {
            if (array_key_exists('status', $data)) {
                $fields['status'] = $data['status'] ?? $product->status;
            }
            $product->update($fields);
        } else {
            $product = Product::create($fields + ['created_by' => $request->submitted_by, 'status' => $data['status'] ?? 'active', 'published_at' => now()]);
            $request->product_id = $product->id;
        }
        if (array_key_exists('variants', $data)) {
            $this->editor->syncVariants($product, $data['variants'] ?? [], writeInventory: false);
        }
        if (array_key_exists('images', $data)) {
            $this->images->replaceForProduct($product, $data['images'] ?? []);
        }
        $request->save();
    }

    private function snapshot(Product $product): array
    {
        $product->load(['variants', 'images']);
        $snapshot = $product->toArray();
        $snapshot['variants'] = $product->variants->sortBy('id')->map(fn ($variant) => $variant->only([
            'id', 'sku', 'name', 'price', 'compare_at_price', 'color', 'size', 'weight_grams', 'grip_size', 'is_active',
        ]))->values()->all();
        $snapshot['images'] = $product->images->map(fn ($image) => $image->only(['id', 'path', 'variant_id', 'is_primary', 'sort_order']))->all();

        return $snapshot;
    }

    private function canonical(mixed $value): string
    {
        if (is_array($value)) {
            if (! array_is_list($value)) {
                ksort($value);
            }

            return json_encode(array_map(fn ($item) => $this->canonical($item), $value));
        }

        return json_encode($value);
    }
}
