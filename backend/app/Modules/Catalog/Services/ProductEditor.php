<?php

namespace App\Modules\Catalog\Services;

use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Inventory\Models\Inventory;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/** One product-data contract shared by direct administration and approval. */
class ProductEditor
{
    public function validate(array $input, bool $isUpdate = false, ?int $productId = null): array
    {
        $request = new Request($input);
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

        $validator = Validator::make($request->all(), $rules, [
            'required' => 'Vui lòng nhập :attribute.', 'required_with' => 'Vui lòng nhập :attribute.',
            'exists' => ':attribute không tồn tại.', 'unique' => ':attribute đã được sử dụng.',
            'numeric' => ':attribute phải là số.', 'integer' => ':attribute phải là số nguyên.',
            'min' => ':attribute phải từ :min trở lên.', 'max' => ':attribute không được vượt quá :max.',
            'in' => ':attribute không hợp lệ.', 'array' => ':attribute phải là danh sách hợp lệ.',
        ], ['name' => 'Tên sản phẩm', 'sku' => 'SKU', 'category_id' => 'Danh mục', 'brand_id' => 'Thương hiệu',
            'base_price' => 'Giá niêm yết', 'variants.*.sku' => 'SKU phiên bản', 'variants.*.price' => 'Giá phiên bản',
            'variants.*.quantity' => 'Tồn kho', 'status' => 'Trạng thái', 'slug' => 'Đường dẫn']);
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

    public function fields(array $data, ?Product $existing = null): array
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

    public function syncVariants(Product $product, array $variants, bool $writeInventory = true): void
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
            if ($writeInventory && array_key_exists('quantity', $v)) {
                $inv->update(['quantity' => (int) $v['quantity']]);
            }
        }
        $product->variants()->whereNotIn('id', $keep)->get()->each->delete();
    }
}
