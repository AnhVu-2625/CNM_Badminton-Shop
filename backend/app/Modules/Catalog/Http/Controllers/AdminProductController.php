<?php

namespace App\Modules\Catalog\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Catalog\Services\ProductImageService;
use App\Modules\Inventory\Models\Inventory;
use App\Modules\Orders\Models\OrderItem;
use App\Modules\ProductApprovals\Models\ProductApprovalHistory;
use App\Modules\ProductApprovals\Models\ProductApprovalRequest;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class AdminProductController extends Controller
{
    public function __construct(private readonly ProductImageService $images)
    {
    }

    public function index(Request $request)
    {
        $q = Product::with(['category', 'brand', 'variants.inventory', 'images'])->orderByDesc('id');
        if ($s = trim((string) $request->query('q', ''))) {
            $q->where(fn ($w) => $w->whereLike('name', "%{$s}%", caseSensitive: false)->orWhereLike('sku', "%{$s}%", caseSensitive: false));
        }
        if ($status = $request->query('status')) {
            $q->where('status', $status);
        }
        if ($category = $request->query('category_id')) {
            $q->where('category_id', $category);
        }
        if ($brand = $request->query('brand_id')) {
            $q->where('brand_id', $brand);
        }

        return response()->json($q->paginate(min(max((int) $request->query('per_page', 15), 1), 50)));
    }

    public function show($id)
    {
        return response()->json(['data' => Product::with(['category', 'brand', 'variants.inventory', 'images'])->findOrFail($id)]);
    }

    public function store(Request $request)
    {
        $data = $this->validateData($request);
        $user = $request->user();
        if ($user->hasRole('ADMIN')) {
            $product = DB::transaction(function () use ($data, $user) {
                $status = $data['status'] ?? 'active';
                $fields = $this->productFields($data) + [
                    'created_by' => $user->id,
                    'approved_by' => $user->id,
                    'published_at' => $status === 'active' ? now() : null,
                    'status' => $status,
                ];
                $product = Product::create($fields);
                if (array_key_exists('variants', $data)) {
                    $this->syncVariants($product, $data['variants'] ?? []);
                }
                if (array_key_exists('images', $data)) {
                    $this->images->replaceForProduct($product, $data['images'] ?? []);
                }

                return $product->load(['variants.inventory', 'images', 'category', 'brand']);
            });

            return response()->json(['data' => $product, 'message' => 'Tạo sản phẩm thành công.'], 201);
        }
        // employee => approval request
        $req = $this->makeRequest(null, 'create', $data, $request->user()->id);

        return response()->json(['data' => $req, 'message' => 'Đã gửi yêu cầu thêm sản phẩm chờ Admin duyệt.'], 202);
    }

    public function update(Request $request, $id)
    {
        $product = Product::with(['variants.inventory', 'images', 'category', 'brand'])->findOrFail($id);
        $data = $this->validateData($request, true, $product->id);
        $user = $request->user();
        if ($user->hasRole('ADMIN')) {
            $product = DB::transaction(function () use ($product, $data) {
                $fields = $this->productFields($data, $product);
                if (array_key_exists('status', $data) && $data['status'] !== null) {
                    $fields['status'] = $data['status'];
                    if ($data['status'] === 'active' && ! $product->published_at) {
                        $fields['published_at'] = now();
                    }
                }
                $product->update($fields);
                if (array_key_exists('variants', $data)) {
                    $this->syncVariants($product, $data['variants'] ?? []);
                }
                if (array_key_exists('images', $data)) {
                    $this->images->replaceForProduct($product, $data['images'] ?? []);
                }

                return $product->fresh()->load(['variants.inventory', 'images', 'category', 'brand']);
            });

            return response()->json(['data' => $product, 'message' => 'Cập nhật sản phẩm thành công.']);
        }
        $old = $product->toArray();
        $old['variants'] = $product->variants->toArray();
        $req = $this->makeRequest($product->id, 'update', $data, $request->user()->id, $old);

        return response()->json(['data' => $req, 'message' => 'Đã gửi yêu cầu cập nhật chờ Admin duyệt.'], 202);
    }

    public function destroy(Request $request, $id)
    {
        $product = Product::with('variants.inventory')->findOrFail($id);
        $user = $request->user();
        if ($user->hasRole('ADMIN')) {
            $hasOrderHistory = OrderItem::where('product_id', $product->id)->exists();
            if ($hasOrderHistory) {
                // Sản phẩm đã phát sinh đơn hàng: chỉ ngừng kinh doanh, giữ lại dữ liệu lịch sử.
                $product->update(['status' => 'inactive']);
                $message = 'Sản phẩm đã có lịch sử đơn hàng nên được chuyển sang ngừng kinh doanh thay vì xóa.';
            } else {
                $product->update(['status' => 'inactive']);
                $product->delete();
                $message = 'Đã ngừng kinh doanh và xóa sản phẩm.';
            }

            return response()->json(['message' => $message, 'data' => $product->fresh()]);
        }
        $old = $product->toArray();
        $old['variants'] = $product->variants->toArray();
        $req = $this->makeRequest($product->id, 'delete', ['status' => 'inactive'], $request->user()->id, $old);

        return response()->json(['data' => $req, 'message' => 'Đã gửi yêu cầu ngừng kinh doanh chờ Admin duyệt.'], 202);
    }

    private function validateData(Request $request, bool $isUpdate = false, ?int $productId = null): array
    {
        $req = $isUpdate ? 'sometimes' : 'required';
        $rules = [
            'category_id' => [$isUpdate ? 'sometimes' : 'required', 'integer', Rule::exists('categories', 'id')->whereNull('deleted_at')],
            'brand_id' => 'nullable|integer|exists:brands,id',
            'name' => "$req|string|max:255",
            'slug' => ['nullable', 'string', 'max:255', Rule::unique('products', 'slug')->ignore($productId)],
            'sku' => [$isUpdate ? 'sometimes' : 'required', 'required', 'string', 'max:100', Rule::unique('products', 'sku')->ignore($productId)],
            'short_description' => 'nullable|string|max:2000',
            'description' => 'nullable|string',
            'base_price' => "$req|numeric|min:0",
            'status' => 'nullable|in:draft,pending,active,inactive,out_of_stock',
            'is_featured' => 'boolean',
            'thumbnail' => 'nullable|string|max:500',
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
            'images' => 'nullable|array',
            'images.*.path' => 'required|string|max:500',
            'images.*.variant_id' => 'nullable|integer',
            'images.*.is_primary' => 'boolean',
            'images.*.sort_order' => 'nullable|integer|min:0',
        ];

        $validator = Validator::make($request->all(), $rules);
        $validator->after(function ($validator) use ($request, $isUpdate, $productId) {
            $rawProductSku = $request->has('sku')
                ? trim((string) $request->input('sku', ''))
                : ($productId ? trim((string) (Product::withTrashed()->find($productId)?->sku ?? '')) : '');
            $productSkuKey = mb_strtolower($rawProductSku);

            if ($request->has('sku') && $rawProductSku !== '') {
                $dupProduct = Product::withTrashed()
                    ->whereRaw('LOWER(sku) = ?', [$productSkuKey])
                    ->when($productId, fn ($q) => $q->whereKeyNot($productId))
                    ->exists();
                $dupVariant = ProductVariant::withTrashed()
                    ->whereRaw('LOWER(sku) = ?', [$productSkuKey])
                    ->exists();
                if ($dupProduct || $dupVariant) {
                    $validator->errors()->add('sku', 'Mã SKU sản phẩm đã tồn tại (không phân biệt hoa/thường).');
                }
            }

            $variants = $request->input('variants');
            if (! is_array($variants)) {
                return;
            }
            $seen = [];
            foreach ($variants as $i => $v) {
                if (! is_array($v)) {
                    continue;
                }
                $sku = trim((string) ($v['sku'] ?? ''));
                if ($sku === '') {
                    continue;
                }
                $key = mb_strtolower($sku);
                if ($productSkuKey !== '' && $key === $productSkuKey) {
                    $validator->errors()->add("variants.{$i}.sku", 'SKU biến thể không được trùng với SKU sản phẩm.');
                    continue;
                }
                if (isset($seen[$key])) {
                    $validator->errors()->add("variants.{$i}.sku", 'SKU biến thể bị trùng trong danh sách.');
                    continue;
                }
                $seen[$key] = true;

                $query = ProductVariant::withTrashed()->whereRaw('LOWER(sku) = ?', [$key]);
                if (! empty($v['id'])) {
                    $vid = (int) $v['id'];
                    if (! $isUpdate || ! $productId || ! ProductVariant::withTrashed()->where('product_id', $productId)->whereKey($vid)->exists()) {
                        $validator->errors()->add("variants.{$i}.id", 'Biến thể không thuộc sản phẩm này.');
                        continue;
                    }
                    $query->whereKeyNot($vid);
                }
                $dupInProducts = Product::withTrashed()
                    ->whereRaw('LOWER(sku) = ?', [$key])
                    ->exists();
                if ($query->exists() || $dupInProducts) {
                    $validator->errors()->add("variants.{$i}.sku", 'SKU biến thể đã tồn tại.');
                }
            }
        });

        if ($validator->fails()) {
            throw new ValidationException($validator);
        }

        return $validator->validated();
    }

    private function productFields(array $data, ?Product $existing = null): array
    {
        $fields = collect($data)->only([
            'category_id', 'brand_id', 'name', 'sku', 'short_description', 'description',
            'base_price', 'is_featured', 'thumbnail', 'specs',
        ])->toArray();

        if ($existing) {
            if (array_key_exists('slug', $data) && trim((string) $data['slug']) !== '') {
                $fields['slug'] = $data['slug'];
            }
        } else {
            $fields['slug'] = trim((string) ($data['slug'] ?? '')) !== ''
                ? $data['slug']
                : $this->uniqueProductSlug($data['name']);
        }

        return $fields;
    }

    private function uniqueProductSlug(string $name): string
    {
        $base = Str::slug($name) ?: 'san-pham';
        $candidate = $base;
        $i = 2;
        while (Product::withTrashed()->where('slug', $candidate)->exists()) {
            $candidate = $base.'-'.$i++;
        }

        return $candidate;
    }

    private function syncVariants(Product $product, array $variants): void
    {
        $keep = [];
        foreach ($variants as $v) {
            $variant = ! empty($v['id'])
                ? ProductVariant::withTrashed()->where('product_id', $product->id)->find($v['id'])
                : null;
            if ($variant) {
                if ($variant->trashed()) {
                    $variant->restore();
                }
                // Giữ nguyên các trường không gửi lên (đặc biệt is_active=false, color, size, grip_size) khi cập nhật biến thể cũ.
                $updatePayload = [
                    'sku' => $v['sku'],
                    'price' => $v['price'],
                ];
                foreach (['name', 'compare_at_price', 'color', 'size', 'weight_grams', 'grip_size', 'is_active'] as $optionalField) {
                    if (array_key_exists($optionalField, $v)) {
                        $updatePayload[$optionalField] = $v[$optionalField];
                    }
                }
                $variant->update($updatePayload);
            } else {
                $variant = $product->variants()->create([
                    'sku' => $v['sku'],
                    'name' => $v['name'] ?? null,
                    'price' => $v['price'],
                    'compare_at_price' => $v['compare_at_price'] ?? null,
                    'color' => $v['color'] ?? null,
                    'size' => $v['size'] ?? null,
                    'weight_grams' => $v['weight_grams'] ?? null,
                    'grip_size' => $v['grip_size'] ?? null,
                    'is_active' => $v['is_active'] ?? true,
                ]);
            }
            $keep[] = $variant->id;
            $inv = Inventory::firstOrCreate(['variant_id' => $variant->id], ['quantity' => 0, 'min_stock' => 5]);
            if (array_key_exists('quantity', $v)) {
                $inv->update(['quantity' => (int) $v['quantity']]);
            }
        }
        $product->variants()->whereNotIn('id', $keep)->get()->each->delete();
    }

    private function makeRequest(?int $productId, string $type, array $proposed, int $userId, ?array $old = null)
    {
        $req = ProductApprovalRequest::create([
            'product_id' => $productId, 'submitted_by' => $userId, 'type' => $type, 'status' => 'pending',
            'old_data' => $old, 'proposed_data' => $proposed, 'submitted_at' => now(),
        ]);
        ProductApprovalHistory::create(['request_id' => $req->id, 'action' => 'submitted', 'actor_id' => $userId, 'payload' => $proposed]);

        return $req->load(['product', 'submitter:id,name']);
    }
}
