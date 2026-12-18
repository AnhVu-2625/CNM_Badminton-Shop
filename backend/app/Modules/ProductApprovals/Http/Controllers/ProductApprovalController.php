<?php

namespace App\Modules\ProductApprovals\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Inventory\Models\Inventory;
use App\Modules\ProductApprovals\Models\ProductApprovalHistory;
use App\Modules\ProductApprovals\Models\ProductApprovalRequest;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class ProductApprovalController extends Controller
{
    public function index(Request $request)
    {
        $q = ProductApprovalRequest::with(['product:id,name,sku,status', 'submitter:id,name', 'reviewer:id,name'])->orderByDesc('id');
        $user = $request->user();
        if ($user->hasRole('EMPLOYEE') && ! $user->hasRole('ADMIN')) {
            $q->where('submitted_by', $user->id);
        }
        if ($status = $request->query('status')) {
            $q->where('status', $status);
        }
        if ($type = $request->query('type')) {
            $q->where('type', $type);
        }

        return response()->json($q->paginate(min((int) $request->query('per_page', 15), 50)));
    }

    public function show($id)
    {
        $req = ProductApprovalRequest::with(['product.variants.inventory', 'submitter:id,name', 'reviewer:id,name', 'histories.actor:id,name'])->findOrFail($id);
        $this->authorizeView($req);

        return response()->json(['data' => $req]);
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'product_id' => 'nullable|exists:products,id',
            'type' => 'required|in:create,update,delete',
            'proposed_data' => 'required|array',
            'reason' => 'nullable|string',
        ]);
        $old = null;
        if ($data['type'] !== 'create' && ! empty($data['product_id'])) {
            $p = Product::with('variants.inventory')->find($data['product_id']);
            $old = $p?->toArray();
            if ($p) {
                $old['variants'] = $p->variants->toArray();
            }
        }
        $req = ProductApprovalRequest::create([
            'product_id' => $data['product_id'] ?? null, 'submitted_by' => $request->user()->id, 'type' => $data['type'],
            'status' => 'pending', 'old_data' => $old, 'proposed_data' => $data['proposed_data'], 'reason' => $data['reason'] ?? null, 'submitted_at' => now(),
        ]);
        ProductApprovalHistory::create(['request_id' => $req->id, 'action' => 'submitted', 'actor_id' => $request->user()->id, 'payload' => $data['proposed_data']]);

        return response()->json(['data' => $req, 'message' => 'Đã gửi yêu cầu phê duyệt.'], 201);
    }

    public function approve(Request $request, $id)
    {
        $this->ensureAdmin($request);
        $req = ProductApprovalRequest::with('product')->findOrFail($id);
        if ($req->status !== 'pending') {
            return response()->json(['message' => 'Yêu cầu không ở trạng thái chờ duyệt.'], 422);
        }
        DB::transaction(function () use ($req, $request) {
            $data = $req->proposed_data ?? [];
            if ($req->type === 'create') {
                $product = Product::create([
                    'category_id' => $data['category_id'], 'brand_id' => $data['brand_id'] ?? null, 'name' => $data['name'],
                    'slug' => $data['slug'] ?? Str::slug($data['name']).'-'.Str::lower(Str::random(5)), 'sku' => $data['sku'],
                    'short_description' => $data['short_description'] ?? null, 'description' => $data['description'] ?? null,
                    'base_price' => $data['base_price'] ?? 0, 'status' => $data['status'] ?? 'active', 'is_featured' => $data['is_featured'] ?? false,
                    'thumbnail' => $data['thumbnail'] ?? null, 'specs' => $data['specs'] ?? null, 'created_by' => $req->submitted_by,
                    'approved_by' => $request->user()->id, 'published_at' => now(),
                ]);
                $this->syncVariants($product, $data['variants'] ?? []);
                $req->product_id = $product->id;
            } elseif ($req->type === 'update') {
                $product = Product::findOrFail($req->product_id);
                $fields = collect($data)->only(['category_id', 'brand_id', 'name', 'sku', 'short_description', 'description', 'base_price', 'status', 'is_featured', 'thumbnail', 'specs'])->toArray();
                if (isset($data['name'])) {
                    $fields['slug'] = $data['slug'] ?? Str::slug($data['name']).'-'.Str::lower(Str::random(5));
                }
                $fields['approved_by'] = $request->user()->id;
                $product->update($fields);
                if (isset($data['variants'])) {
                    $this->syncVariants($product, $data['variants']);
                }
            } elseif ($req->type === 'delete') {
                $product = Product::findOrFail($req->product_id);
                $product->update(['status' => 'inactive', 'approved_by' => $request->user()->id]);
                $product->delete();
            }
            $req->update(['status' => 'approved', 'reviewed_by' => $request->user()->id, 'reviewed_at' => now()]);
            ProductApprovalHistory::create(['request_id' => $req->id, 'action' => 'approved', 'actor_id' => $request->user()->id, 'note' => $request->input('note')]);
        });

        return response()->json(['message' => 'Đã phê duyệt yêu cầu.', 'data' => $req->fresh(['product', 'submitter', 'reviewer'])]);
    }

    public function reject(Request $request, $id)
    {
        $this->ensureAdmin($request);
        $data = $request->validate(['reason' => 'required|string|max:1000']);
        $req = ProductApprovalRequest::findOrFail($id);
        if ($req->status !== 'pending') {
            return response()->json(['message' => 'Yêu cầu không ở trạng thái chờ duyệt.'], 422);
        }
        $req->update(['status' => 'rejected', 'reviewed_by' => $request->user()->id, 'reviewed_at' => now(), 'reason' => $data['reason']]);
        ProductApprovalHistory::create(['request_id' => $req->id, 'action' => 'rejected', 'actor_id' => $request->user()->id, 'note' => $data['reason']]);

        return response()->json(['message' => 'Đã từ chối yêu cầu.', 'data' => $req->fresh()]);
    }

    public function cancel(Request $request, $id)
    {
        $req = ProductApprovalRequest::findOrFail($id);
        $user = $request->user();
        if (! $user->hasRole('ADMIN') && $req->submitted_by !== $user->id) {
            return response()->json(['message' => 'Forbidden'], 403);
        }
        if ($req->status !== 'pending') {
            return response()->json(['message' => 'Chỉ có thể hủy yêu cầu đang chờ.'], 422);
        }
        $req->update(['status' => 'cancelled']);
        ProductApprovalHistory::create(['request_id' => $req->id, 'action' => 'cancelled', 'actor_id' => $user->id]);

        return response()->json(['message' => 'Đã hủy yêu cầu.']);
    }

    private function ensureAdmin(Request $request): void
    {
        abort_unless($request->user()?->hasRole('ADMIN'), 403, 'Chỉ Admin được phép thực hiện.');
    }

    private function authorizeView($req): void
    {
        $u = request()->user();
        if ($u->hasRole('ADMIN')) {
            return;
        }
        abort_unless($req->submitted_by === $u->id, 403);
    }

    private function syncVariants(Product $product, array $variants): void
    {
        $keep = [];
        foreach ($variants as $v) {
            $payload = ['sku' => $v['sku'], 'name' => $v['name'] ?? null, 'price' => $v['price'] ?? 0, 'compare_at_price' => $v['compare_at_price'] ?? null, 'color' => $v['color'] ?? null, 'size' => $v['size'] ?? null, 'weight_grams' => $v['weight_grams'] ?? null, 'grip_size' => $v['grip_size'] ?? null, 'is_active' => $v['is_active'] ?? true];
            $variant = ! empty($v['id']) ? ProductVariant::where('product_id', $product->id)->find($v['id']) : null;
            if ($variant) {
                $variant->update($payload);
            } else {
                $variant = $product->variants()->create($payload);
            }
            $keep[] = $variant->id;
            $inv = Inventory::firstOrCreate(['variant_id' => $variant->id], ['quantity' => 0, 'min_stock' => 5]);
            if (array_key_exists('quantity', $v)) {
                $inv->update(['quantity' => (int) $v['quantity']]);
            }
        }
        if (! empty($keep)) {
            $product->variants()->whereNotIn('id', $keep)->delete();
        }
    }
}
