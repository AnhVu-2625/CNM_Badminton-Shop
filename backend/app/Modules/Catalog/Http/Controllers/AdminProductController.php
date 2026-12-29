<?php

namespace App\Modules\Catalog\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Inventory\Models\Inventory;
use App\Modules\ProductApprovals\Services\ApprovalFlow;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class AdminProductController extends Controller
{
    public function index(Request $request)
    {
        $q = Product::with(['category', 'brand', 'variants.inventory'])->orderByDesc('id');
        if ($s = $request->query('q')) {
            $q->where(fn ($w) => $w->where('name', 'like', "%$s%")->orWhere('sku', 'like', "%$s%"));
        }
        if ($status = $request->query('status')) {
            $q->where('status', $status);
        }

        return response()->json($q->paginate(min((int) $request->query('per_page', 15), 50)));
    }

    public function show($id)
    {
        return response()->json(['data' => Product::with(['category', 'brand', 'variants.inventory', 'images'])->findOrFail($id)]);
    }

    public function store(Request $request)
    {
        if (! $request->user()->hasRole('ADMIN')) {
            return $this->propose($request, 'create');
        }
        $data = $this->validateData($request);
        $user = $request->user();
        if ($user->hasRole('ADMIN')) {
            $product = DB::transaction(function () use ($data, $user) {
                $product = Product::create($this->productFields($data) + ['created_by' => $user->id, 'approved_by' => $user->id, 'published_at' => now(), 'status' => $data['status'] ?? 'active']);
                $this->syncVariants($product, $data['variants'] ?? []);

                return $product->load(['variants.inventory', 'category', 'brand']);
            });

            return response()->json(['data' => $product, 'message' => 'Tạo sản phẩm thành công.'], 201);
        }
    }

    public function update(Request $request, $id)
    {
        if (! $request->user()->hasRole('ADMIN')) {
            return $this->propose($request, 'update', $id);
        }
        $product = Product::with(['variants.inventory', 'images', 'category', 'brand'])->findOrFail($id);
        $data = $this->validateData($request, true);
        $user = $request->user();
        if ($user->hasRole('ADMIN')) {
            $product = DB::transaction(function () use ($product, $data) {
                $product->update($this->productFields($data) + ['status' => $data['status'] ?? $product->status]);
                if (isset($data['variants'])) {
                    $this->syncVariants($product, $data['variants']);
                }

                return $product->load(['variants.inventory', 'category', 'brand']);
            });

            return response()->json(['data' => $product, 'message' => 'Cập nhật sản phẩm thành công.']);
        }
    }

    public function destroy(Request $request, $id)
    {
        if (! $request->user()->hasRole('ADMIN')) {
            return $this->propose($request, 'delete', $id);
        }
        $product = Product::with('variants.inventory')->findOrFail($id);
        $user = $request->user();
        if ($user->hasRole('ADMIN')) {
            $product->update(['status' => 'inactive']);
            $product->delete();

            return response()->json(['message' => 'Đã ngừng kinh doanh sản phẩm.']);
        }
    }

    private function propose(Request $request, string $type, $id = null)
    {
        $row = app(ApprovalFlow::class)->submit($request->user(), [
            'type' => $type, 'product_id' => $id,
            'reason' => $request->input('reason'), 'proposed_data' => $request->except('reason'),
        ]);

        return response()->json(['data' => $row->load(['product', 'submitter:id,name']), 'message' => 'Đã gửi yêu cầu chờ Admin duyệt.'], 202);
    }

    private function validateData(Request $request, bool $isUpdate = false): array
    {
        $req = $isUpdate ? 'sometimes' : 'required';

        return $request->validate([
            'category_id' => "$req|exists:categories,id",
            'brand_id' => 'nullable|exists:brands,id',
            'name' => "$req|string|max:255",
            'slug' => 'nullable|string|max:255',
            'sku' => "$req|string|max:100",
            'short_description' => 'nullable|string',
            'description' => 'nullable|string',
            'base_price' => "$req|numeric|min:0",
            'status' => 'nullable|in:draft,pending,active,inactive,out_of_stock',
            'is_featured' => 'boolean',
            'thumbnail' => 'nullable|string',
            'specs' => 'nullable|array',
            'variants' => 'nullable|array',
            'variants.*.id' => 'nullable|integer',
            'variants.*.sku' => 'required_with:variants|string|max:100',
            'variants.*.name' => 'nullable|string|max:255',
            'variants.*.price' => 'required_with:variants|numeric|min:0',
            'variants.*.compare_at_price' => 'nullable|numeric|min:0',
            'variants.*.color' => 'nullable|string|max:60',
            'variants.*.size' => 'nullable|string|max:60',
            'variants.*.weight_grams' => 'nullable|integer|min:0',
            'variants.*.grip_size' => 'nullable|string|max:30',
            'variants.*.quantity' => 'nullable|integer|min:0',
            'variants.*.is_active' => 'boolean',
        ]);
    }

    private function productFields(array $data): array
    {
        $fields = collect($data)->only(['category_id', 'brand_id', 'name', 'sku', 'short_description', 'description', 'base_price', 'is_featured', 'thumbnail', 'specs'])->toArray();
        $fields['slug'] = $data['slug'] ?? Str::slug($data['name']).'-'.Str::lower(Str::random(5));

        return $fields;
    }

    private function syncVariants(Product $product, array $variants): void
    {
        $keep = [];
        foreach ($variants as $v) {
            $payload = [
                'sku' => $v['sku'], 'name' => $v['name'] ?? null, 'price' => $v['price'],
                'compare_at_price' => $v['compare_at_price'] ?? null, 'color' => $v['color'] ?? null, 'size' => $v['size'] ?? null,
                'weight_grams' => $v['weight_grams'] ?? null, 'grip_size' => $v['grip_size'] ?? null, 'is_active' => $v['is_active'] ?? true,
            ];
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
