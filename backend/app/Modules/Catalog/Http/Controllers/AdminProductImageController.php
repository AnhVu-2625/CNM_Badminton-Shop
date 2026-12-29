<?php

namespace App\Modules\Catalog\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Catalog\Http\Requests\StoreProductImageRequest;
use App\Modules\Catalog\Http\Requests\UpdateProductImageRequest;
use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Models\ProductImage;
use App\Modules\Catalog\Services\ProductImageService;

class AdminProductImageController extends Controller
{
    public function __construct(private readonly ProductImageService $images)
    {
    }

    public function index(Product $product)
    {
        return response()->json([
            'data' => $product->images()->with('variant:id,sku,name')->orderBy('sort_order')->orderBy('id')->get(),
        ]);
    }

    public function store(StoreProductImageRequest $request, Product $product)
    {
        return response()->json([
            'data' => $this->images->add($product, $request->validated(), $request->file('file'))->load('variant:id,sku,name'),
            'message' => 'Đã thêm ảnh sản phẩm.',
        ], 201);
    }

    public function update(UpdateProductImageRequest $request, Product $product, ProductImage $image)
    {
        return response()->json([
            'data' => $this->images->update($product, $image, $request->validated())->load('variant:id,sku,name'),
            'message' => 'Đã cập nhật ảnh sản phẩm.',
        ]);
    }

    public function destroy(Product $product, ProductImage $image)
    {
        $this->images->delete($product, $image);

        return response()->json(['message' => 'Đã xóa ảnh sản phẩm.']);
    }
}
