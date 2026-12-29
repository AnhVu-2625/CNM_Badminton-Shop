<?php

namespace App\Modules\Catalog\Services;

use App\Modules\Catalog\Models\Brand;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class BrandService
{
    public function create(array $data): Brand
    {
        $data['slug'] = $this->uniqueSlug($data['slug'] ?? null, $data['name']);
        $data['is_active'] = $data['is_active'] ?? true;

        return Brand::create($data)->loadCount('products');
    }

    public function update(Brand $brand, array $data): Brand
    {
        if (array_key_exists('slug', $data)) {
            $slug = trim((string) ($data['slug'] ?? ''));
            $data['slug'] = $slug !== '' ? $slug : $this->uniqueSlug(null, $data['name'] ?? $brand->name, $brand->id);
        }
        $brand->update($data);

        return $brand->fresh()->loadCount('products');
    }

    public function delete(Brand $brand): void
    {
        if ($brand->products()->exists()) {
            throw ValidationException::withMessages([
                'brand' => ['Thương hiệu còn sản phẩm nên không thể xóa. Hãy chuyển sang ẩn thương hiệu.'],
            ]);
        }
        $brand->delete();
    }

    private function uniqueSlug(?string $slug, string $name, ?int $ignoreId = null): string
    {
        $base = Str::slug((string) ($slug ?: $name)) ?: 'thuong-hieu';
        $candidate = $base;
        $i = 2;
        while (Brand::where('slug', $candidate)->when($ignoreId, fn ($q) => $q->whereKeyNot($ignoreId))->exists()) {
            $candidate = $base.'-'.$i++;
        }

        return $candidate;
    }
}
