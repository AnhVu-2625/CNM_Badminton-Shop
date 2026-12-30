<?php

namespace App\Modules\ProductApprovals\Services;

use App\Modules\Catalog\Models\Brand;
use App\Modules\Catalog\Models\Category;
use App\Modules\Catalog\Models\Product;
use App\Modules\Inventory\Models\Inventory;
use App\Modules\ProductApprovals\Models\ProductApprovalRequest;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class ProductProposal
{
    private const FIELDS = ['name', 'sku', 'category_id', 'brand_id', 'base_price', 'description', 'short_description', 'thumbnail', 'specs'];

    private const VARIANT = ['sku', 'name', 'price', 'compare_at_price', 'color', 'size', 'weight_grams', 'grip_size', 'is_active'];

    public function snapshot(int $id): array
    {
        $product = Product::lockForUpdate()->findOrFail($id);
        abort_if($product->status === 'inactive', 409, 'Sản phẩm đã ngừng kinh doanh.');
        $variants = $product->variants()->orderBy('id')->lockForUpdate()->get();

        return $product->only(self::FIELDS) + [
            'status' => $product->status, 'category_name' => $product->category?->name, 'brand_name' => $product->brand?->name,
            'variants' => $variants->map(fn ($v) => $v->only(['id', ...self::VARIANT]))->all(),
            'images' => $product->images()->orderBy('id')->lockForUpdate()->get()->map(fn ($image) => $image->only(['path', 'variant_id', 'is_primary', 'sort_order']))->all(),
        ];
    }

    private function checkSku(string $table, string $sku, ?int $except): void
    {
        if (DB::table($table)->whereRaw('lower(sku) = lower(?)', [$sku])->when($except, fn ($q) => $q->where('id', '!=', $except))->exists()) {
            throw ValidationException::withMessages(['sku' => "SKU $sku đã được sử dụng."]);
        }
    }

    public function prepare(string $type, ?int $id, ?array $old, array $input): array
    {
        if ($type === 'delete') {
            abort_unless($old && ! $input, 422, 'Yêu cầu ngừng bán chỉ cần lý do.');

            return array_replace($old, ['status' => 'inactive']);
        }
        abort_if(array_diff(array_keys($input), [...self::FIELDS, 'variants', 'images']), 422, 'Không thể đề xuất thay đổi tồn kho, trạng thái hoặc trường ngoài phạm vi.');
        $current = $old ?? [];
        $data = array_replace(Arr::only($current, self::FIELDS), $input);
        $sku = ['required', 'string', 'max:100', 'regex:/^[\pL\pN._\/-]+$/u'];
        $price = 'required|numeric|decimal:0,2|gt:0|max:9999999999.99';
        $rules = [
            'name' => 'required|string|max:255', 'sku' => $sku, 'category_id' => 'required|integer|min:1',
            'brand_id' => ($type === 'create' ? 'required' : 'nullable').'|integer|min:1',
            'base_price' => $price, 'description' => 'nullable|string|max:30000', 'short_description' => 'nullable|string|max:3000',
            'thumbnail' => ['nullable', 'string', 'max:255', 'regex:~^(https?://[^\s/]+/|/(?!/))[^\s]*$~i'],
            'specs' => 'nullable|array|max:100', 'variants' => ($type === 'create' ? 'required' : 'sometimes').'|array|list|min:1|max:100',
            'variants.*' => 'array:id,'.implode(',', self::VARIANT),
            'variants.*.id' => 'nullable|integer|min:1', 'variants.*.sku' => [...$sku, 'distinct:ignore_case'],
            'variants.*.price' => $price, 'variants.*.compare_at_price' => 'nullable|numeric|decimal:0,2|min:0|max:9999999999.99',
            'variants.*.name' => 'nullable|string|max:255', 'variants.*.size' => 'nullable|string|max:60',
            'variants.*.color' => 'nullable|string|max:60', 'variants.*.grip_size' => 'nullable|string|max:30',
            'variants.*.weight_grams' => 'nullable|integer|between:0,1000000', 'variants.*.is_active' => 'boolean',
        ];
        validator($data, $rules, ['required' => 'Thiếu :attribute.', 'array' => 'Dữ liệu :attribute không hợp lệ hoặc chứa trường không được phép.',
            'max' => ':attribute vượt giới hạn :max.', 'integer' => ':attribute cần là số nguyên.',
            'numeric' => ':attribute phải là số.', 'min' => ':attribute phải đạt tối thiểu :min.',
            'regex' => ':attribute không đúng định dạng.', 'distinct' => 'SKU biến thể bị trùng.', 'gt' => ':attribute phải lớn hơn 0.',
            'decimal' => ':attribute chỉ được có tối đa hai chữ số thập phân.'],
            ['name' => 'tên sản phẩm', 'category_id' => 'danh mục', 'brand_id' => 'thương hiệu', 'base_price' => 'giá bán', 'thumbnail' => 'đường dẫn ảnh', 'variants' => 'biến thể', 'variants.*.sku' => 'SKU biến thể', 'variants.*.price' => 'giá biến thể'])->validate();
        $category = Category::where('is_active', true)->sharedLock()->find($data['category_id']);
        $brand = isset($data['brand_id']) ? Brand::where('is_active', true)->sharedLock()->find($data['brand_id']) : null;
        abort_if(! $category || (isset($data['brand_id']) && ! $brand), 422, 'Danh mục hoặc thương hiệu không còn hợp lệ.');
        $data['category_id'] = $category->id;
        $data['brand_id'] = $brand?->id;
        $data['category_name'] = $category->name;
        $data['brand_name'] = $brand?->name;
        $data['status'] = $current['status'] ?? 'active';
        $data['images'] = array_key_exists('images', $input)
            ? app(\App\Modules\Catalog\Services\ProductEditor::class)->validate(['images' => $input['images']], true, $id)['images']
            : ($current['images'] ?? []);
        $this->checkSku('products', $data['sku'], $id);
        if ($old && empty($input['specs'])) {
            $data['specs'] = $old['specs'];
        } elseif (isset($input['specs'])) {
            foreach ($input['specs'] ?? [] as $key => $value) {
                abort_if(! is_string($key) || ! trim($key) || ! is_scalar($value), 422, 'Thông số cần tên và giá trị hợp lệ.');
            }
            $data['specs'] = array_replace($current['specs'] ?? [], $input['specs'] ?? []);
        }
        // Keep all existing IDs. Omission never deletes a variant.
        $variants = array_column($current['variants'] ?? [], null, 'id');
        $seen = [];
        $new = [];
        foreach ($input['variants'] ?? [] as $v) {
            $vid = isset($v['id']) ? (int) $v['id'] : null;
            abort_if($vid && (! isset($variants[$vid]) || isset($seen[$vid])), 422, 'Biến thể bị trùng hoặc không thuộc sản phẩm.');
            $this->checkSku('product_variants', $v['sku'], $vid);
            if ($vid) {
                $seen[$vid] = true;
                $variants[$vid] = array_replace($variants[$vid], $v, ['id' => $vid]);
            } else {
                unset($v['id']);
                $new[] = $v + ['is_active' => true];
            }
        }
        $data['variants'] = [...array_values($variants), ...$new];
        abort_if(! $data['variants'] || ! collect($data['variants'])->contains(fn ($v) => $v['is_active']), 422, 'Cần ít nhất một biến thể đang bán.');
        abort_if($old && $data == $old, 422, 'Chưa có thay đổi để gửi.');

        return $data;
    }

    public function apply(ProductApprovalRequest $row, int $admin): void
    {
        $old = $row->type === 'create' ? null : $this->snapshot($row->product_id ?? abort(409, 'Sản phẩm không còn tồn tại.'));
        abort_if($old !== $row->old_data, 409, 'Dữ liệu đã thay đổi. Hãy từ chối để nhân viên kiểm tra và gửi lại.');
        $input = $row->type === 'delete' ? [] : Arr::only($row->proposed_data, [...self::FIELDS, 'variants', 'images']);
        $data = $this->prepare($row->type, $row->product_id, $old, $input);
        abort_if($data != $row->proposed_data, 409, 'Thông tin đề xuất đã thay đổi. Cần gửi lại.');
        $fields = Arr::only($data, self::FIELDS) + ['approved_by' => $admin];
        if (! $old) {
            $product = Product::create($fields + ['status' => 'active', 'created_by' => $row->submitted_by,
                'slug' => Str::limit(Str::slug($data['name']), 210, '').'-'.Str::lower(Str::random(10)), 'published_at' => now()]);
            $row->product_id = $product->id;
        } else {
            $product = Product::findOrFail($row->product_id);
            if ($row->type === 'delete') {
                $product->update(['status' => 'inactive', 'approved_by' => $admin]);

                return;
            }
            $product->update(array_filter($fields, fn ($value, $key) => ! array_key_exists($key, $old) || $value !== $old[$key], ARRAY_FILTER_USE_BOTH));
        }
        $previous = array_column($old['variants'] ?? [], null, 'id');
        foreach ($data['variants'] as $variant) {
            $fields = Arr::only($variant, self::VARIANT);
            if (isset($variant['id'])) {
                $changes = array_filter($fields, fn ($value, $key) => $previous[$variant['id']][$key] !== $value, ARRAY_FILTER_USE_BOTH);
                if ($changes) {
                    $product->variants()->findOrFail($variant['id'])->update($changes);
                }
            } else {
                $created = $product->variants()->create($fields);
                Inventory::firstOrCreate(['variant_id' => $created->id], ['quantity' => 0, 'min_stock' => 5]);
            }
        }
        if ($data['images'] !== ($old['images'] ?? [])) {
            app(\App\Modules\Catalog\Services\ProductImageService::class)->replaceForProduct($product, $data['images']);
        }
    }
}
