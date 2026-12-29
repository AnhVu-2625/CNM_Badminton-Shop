<?php

namespace App\Modules\Catalog\Services;

use App\Modules\Catalog\Models\Category;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class CategoryService
{
    public function create(array $data): Category
    {
        $data['slug'] = $this->uniqueSlug($data['slug'] ?? null, $data['name']);
        $data['is_active'] = $data['is_active'] ?? true;

        return Category::create($data)->loadCount('products');
    }

    public function update(Category $category, array $data): Category
    {
        if (array_key_exists('parent_id', $data) && $data['parent_id'] !== null) {
            $this->guardCycle($category, (int) $data['parent_id']);
        }
        if (array_key_exists('slug', $data)) {
            $slug = trim((string) ($data['slug'] ?? ''));
            $data['slug'] = $slug !== '' ? $slug : $this->uniqueSlug(null, $data['name'] ?? $category->name, $category->id);
        }
        $category->update($data);

        return $category->fresh()->loadCount('products');
    }

    public function delete(Category $category): void
    {
        if ($category->products()->exists()) {
            throw ValidationException::withMessages([
                'category' => ['Danh mục còn sản phẩm nên không thể xóa. Hãy chuyển sang ẩn danh mục.'],
            ]);
        }
        Category::withTrashed()->where('parent_id', $category->id)->update(['parent_id' => null]);
        $category->delete();
    }

    private function uniqueSlug(?string $slug, string $name, ?int $ignoreId = null): string
    {
        $base = Str::slug((string) ($slug ?: $name)) ?: 'danh-muc';
        $candidate = $base;
        $i = 2;
        while (Category::withTrashed()->where('slug', $candidate)->when($ignoreId, fn ($q) => $q->whereKeyNot($ignoreId))->exists()) {
            $candidate = $base.'-'.$i++;
        }

        return $candidate;
    }

    private function guardCycle(Category $category, int $parentId): void
    {
        $cursor = Category::find($parentId);
        $visited = [];
        while ($cursor) {
            if ((int) $cursor->id === (int) $category->id || isset($visited[$cursor->id])) {
                throw ValidationException::withMessages([
                    'parent_id' => ['Danh mục cha không hợp lệ (tạo vòng lặp phân cấp).'],
                ]);
            }
            $visited[$cursor->id] = true;
            $cursor = $cursor->parent_id ? Category::find($cursor->parent_id) : null;
        }
    }
}
