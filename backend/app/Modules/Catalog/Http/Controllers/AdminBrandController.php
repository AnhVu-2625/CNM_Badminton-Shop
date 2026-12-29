<?php

namespace App\Modules\Catalog\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Catalog\Http\Requests\StoreBrandRequest;
use App\Modules\Catalog\Http\Requests\UpdateBrandRequest;
use App\Modules\Catalog\Models\Brand;
use App\Modules\Catalog\Services\BrandService;
use Illuminate\Http\Request;

class AdminBrandController extends Controller
{
    public function __construct(private readonly BrandService $brands)
    {
    }

    public function index(Request $request)
    {
        $query = Brand::withCount('products')->orderBy('name');
        if ($q = trim((string) $request->query('q', ''))) {
            $query->where(fn ($w) => $w->whereLike('name', "%{$q}%", caseSensitive: false)->orWhereLike('slug', "%{$q}%", caseSensitive: false));
        }
        if ($request->query('is_active') !== null && $request->query('is_active') !== '') {
            $query->where('is_active', filter_var($request->query('is_active'), FILTER_VALIDATE_BOOLEAN));
        }
        $perPage = min(max((int) $request->query('per_page', 50), 1), 100);

        return response()->json($query->paginate($perPage));
    }

    public function show(Brand $brand)
    {
        return response()->json(['data' => $brand->loadCount('products')]);
    }

    public function store(StoreBrandRequest $request)
    {
        return response()->json(['data' => $this->brands->create($request->validated()), 'message' => 'Tạo thương hiệu thành công.'], 201);
    }

    public function update(UpdateBrandRequest $request, Brand $brand)
    {
        return response()->json(['data' => $this->brands->update($brand, $request->validated()), 'message' => 'Cập nhật thương hiệu thành công.']);
    }

    public function destroy(Brand $brand)
    {
        $this->brands->delete($brand);

        return response()->json(['message' => 'Đã xóa thương hiệu.']);
    }
}
