<?php

namespace App\Modules\Catalog\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Authentication\Models\User;
use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Services\ProductEditor;
use App\Modules\Catalog\Services\ProductImageService;
use App\Modules\Orders\Models\OrderItem;
use App\Modules\ProductApprovals\Services\ApprovalWorkflow;
use App\Modules\ProductApprovals\Services\ApprovalFlow;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AdminProductController extends Controller
{
    public function __construct(private readonly ProductImageService $images) {}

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
        if (! $request->user()->hasRole('ADMIN')) {
            return $this->propose($request, 'create');
        }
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
    }

    public function update(Request $request, $id)
    {
        if (! $request->user()->hasRole('ADMIN')) {
            return $this->propose($request, 'update', $id);
        }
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
    }

    public function destroy(Request $request, $id)
    {
        if (! $request->user()->hasRole('ADMIN')) {
            return $this->propose($request, 'delete', $id);
        }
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
    }

    private function propose(Request $request, string $type, $id = null)
    {
        $row = app(ApprovalFlow::class)->submit($request->user(), [
            'type' => $type, 'product_id' => $id,
            'reason' => $request->input('reason'), 'proposed_data' => $request->except('reason'),
        ]);

        return response()->json(['data' => $row->load(['product', 'submitter:id,name']), 'message' => 'Đã gửi yêu cầu chờ Admin duyệt.'], 202);
    }

    private function validateData(Request $request, bool $isUpdate = false, ?int $productId = null): array
    {
        return app(ProductEditor::class)->validate($request->all(), $isUpdate, $productId);
    }

    private function productFields(array $data, ?Product $existing = null): array
    {
        return app(ProductEditor::class)->fields($data, $existing);
    }

    private function syncVariants(Product $product, array $variants): void
    {
        app(ProductEditor::class)->syncVariants($product, $variants);
    }

    private function makeRequest(?int $productId, string $type, array $proposed, int $userId, ?array $old = null)
    {
        return app(ApprovalWorkflow::class)->submit(
            User::findOrFail($userId), $type, $proposed, $productId,
        );
    }
}
