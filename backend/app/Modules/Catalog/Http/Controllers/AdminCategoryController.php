<?php

namespace App\Modules\Catalog\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Catalog\Http\Requests\StoreCategoryRequest;
use App\Modules\Catalog\Http\Requests\UpdateCategoryRequest;
use App\Modules\Catalog\Models\Category;
use App\Modules\Catalog\Services\CategoryService;
use Illuminate\Http\Request;

class AdminCategoryController extends Controller
{
    public function __construct(private readonly CategoryService $categories)
    {
    }

    public function index(Request $request)
    {
        $query = Category::withTrashed()->with(['parent:id,name,slug'])->withCount('products')->orderBy('name');
        if ($q = trim((string) $request->query('q', ''))) {
            $query->where(fn ($w) => $w->whereLike('name', "%{$q}%", caseSensitive: false)->orWhereLike('slug', "%{$q}%", caseSensitive: false));
        }
        if ($request->query('is_active') !== null && $request->query('is_active') !== '') {
            $query->where('is_active', filter_var($request->query('is_active'), FILTER_VALIDATE_BOOLEAN));
        }
        if ($request->boolean('only_trashed')) {
            $query->onlyTrashed();
        } elseif (! $request->boolean('with_trashed')) {
            $query->whereNull('deleted_at');
        }
        $perPage = min(max((int) $request->query('per_page', 50), 1), 100);

        return response()->json($query->paginate($perPage));
    }

    public function show(Category $category)
    {
        return response()->json(['data' => $category->load(['parent:id,name,slug'])->loadCount('products')]);
    }

    public function store(StoreCategoryRequest $request)
    {
        return response()->json(['data' => $this->categories->create($request->validated()), 'message' => 'Tạo danh mục thành công.'], 201);
    }

    public function update(UpdateCategoryRequest $request, Category $category)
    {
        return response()->json(['data' => $this->categories->update($category, $request->validated()), 'message' => 'Cập nhật danh mục thành công.']);
    }

    public function destroy(Category $category)
    {
        $this->categories->delete($category);

        return response()->json(['message' => 'Đã xóa danh mục.']);
    }
}
