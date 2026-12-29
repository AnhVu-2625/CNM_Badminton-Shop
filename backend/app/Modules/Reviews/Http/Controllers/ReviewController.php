<?php

namespace App\Modules\Reviews\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Reviews\Http\Requests\ModerateReviewRequest;
use App\Modules\Reviews\Http\Requests\StoreReviewRequest;
use App\Modules\Reviews\Http\Requests\UpdateReviewRequest;
use App\Modules\Reviews\Models\Review;
use App\Modules\Reviews\Services\ReviewService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class ReviewController extends Controller
{
    public function __construct(private readonly ReviewService $reviews)
    {
    }

    /**
     * GET /products/{product}/reviews — công khai, chỉ trả đánh giá đã duyệt (hỗ trợ lọc sao & có hình ảnh).
     */
    public function publicIndex(Request $request, string $product)
    {
        $model = $this->reviews->publicProductOrFail($product);
        $perPage = min(max((int) $request->query('per_page', 10), 1), 50);
        $ratingFilter = $request->query('rating');
        $hasImages = filter_var($request->query('has_images', false), FILTER_VALIDATE_BOOLEAN);

        $query = Review::query()
            ->with('user:id,name,avatar')
            ->where('product_id', $model->id)
            ->where('status', 'approved');

        if ($ratingFilter !== null && $ratingFilter !== '' && in_array((int) $ratingFilter, [1, 2, 3, 4, 5], true)) {
            $query->where('rating', (int) $ratingFilter);
        }
        if ($hasImages) {
            $query->whereNotNull('images')
                ->whereRaw("TRIM(CAST(images AS TEXT)) NOT IN ('', '[]', 'null')");
        }

        $paginator = $query
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate($perPage);

        return response()->json(array_merge($paginator->toArray(), [
            'summary' => $this->reviews->summary($model->id),
        ]));
    }

    /**
     * POST /reviews/images — khách hàng đã đăng nhập tải ảnh hoặc video đính kèm đánh giá lên storage công khai.
     */
    public function uploadImage(Request $request)
    {
        $validated = $request->validate([
            'image' => ['required', 'file', 'mimes:jpg,jpeg,png,webp,mp4,webm,mov', 'max:10240'],
        ], [
            'image.required' => 'Vui lòng chọn tệp ảnh hoặc video.',
            'image.file' => 'Tệp tải lên không hợp lệ.',
            'image.mimes' => 'Chỉ hỗ trợ ảnh (JPG/PNG/WebP) hoặc video (MP4/WebM/MOV).',
            'image.max' => 'Tệp ảnh/video đánh giá tối đa 10MB.',
        ]);

        $file = $validated['image'];
        $mime = (string) ($file->getMimeType() ?: $file->getClientMimeType() ?: '');
        $kind = str_starts_with($mime, 'video/') ? 'video' : 'image';
        $stored = Storage::disk('public')->putFile('reviews', $file);
        $path = '/storage/'.ltrim((string) $stored, '/');

        return response()->json([
            'data' => [
                'path' => $path,
                'kind' => $kind,
            ],
            'message' => $kind === 'video' ? 'Tải video đánh giá thành công.' : 'Tải ảnh đánh giá thành công.',
        ], 201);
    }

    /**
     * GET /reviews/mine — khách hàng xem toàn bộ đánh giá của chính mình.
     */
    public function mine(Request $request)
    {
        $perPage = min(max((int) $request->query('per_page', 10), 1), 50);

        $paginator = Review::query()
            ->with(['product:id,name,slug,thumbnail,base_price', 'orderItem.order:id,code,status'])
            ->where('user_id', $request->user()->id)
            ->orderByDesc('id')
            ->paginate($perPage);

        return response()->json($paginator);
    }

    /**
     * GET /reviews/eligible — sản phẩm trong đơn đã hoàn thành còn được đánh giá.
     */
    public function eligible(Request $request)
    {
        return response()->json(['data' => $this->reviews->eligibleItems($request->user())]);
    }

    /**
     * POST /reviews — khách hàng tạo đánh giá cho sản phẩm thuộc đơn đã hoàn thành.
     */
    public function store(StoreReviewRequest $request)
    {
        $review = $this->reviews->create($request->user(), $request->validated());

        return response()->json([
            'data' => $review,
            'message' => 'Gửi đánh giá thành công.',
        ], 201);
    }

    /**
     * PUT/PATCH /reviews/{review} — chỉ chủ sở hữu được sửa đánh giá của mình.
     */
    public function update(UpdateReviewRequest $request, Review $review)
    {
        $updated = $this->reviews->update($request->user(), $review, $request->validated());

        $message = match ($updated->status) {
            'hidden' => 'Đã cập nhật đánh giá (đánh giá đang bị ẩn bởi quản trị viên).',
            'pending' => 'Đã cập nhật đánh giá, đang chờ kiểm duyệt lại.',
            default => 'Đã cập nhật đánh giá.',
        };

        return response()->json([
            'data' => $updated,
            'message' => $message,
        ]);
    }

    /**
     * DELETE /reviews/{review} — chủ sở hữu hoặc Admin được xóa đánh giá.
     */
    public function destroy(Request $request, Review $review)
    {
        $this->reviews->delete($request->user(), $review);

        return response()->json(['message' => 'Đã xóa đánh giá.']);
    }

    /**
     * GET /admin/reviews — Admin xem toàn bộ đánh giá gồm cả chờ duyệt và đang ẩn.
     */
    public function adminIndex(Request $request)
    {
        $filters = $request->validate([
            'status' => ['nullable', 'in:pending,approved,hidden'],
            'product_id' => ['nullable', 'integer', 'min:1'],
            'rating' => ['nullable', 'integer', 'between:1,5'],
            'q' => ['nullable', 'string', 'max:255'],
            'per_page' => ['nullable', 'integer', 'between:1,50'],
        ]);

        $query = Review::query()
            ->with(['product:id,name,slug,thumbnail', 'user:id,name,email', 'orderItem.order:id,code,status']);

        if (! empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }
        if (! empty($filters['product_id'])) {
            $query->where('product_id', $filters['product_id']);
        }
        if (! empty($filters['rating'])) {
            $query->where('rating', $filters['rating']);
        }
        if (! empty($filters['q'])) {
            $term = trim((string) $filters['q']);
            $query->where(function ($query) use ($term) {
                $query->whereLike('content', "%{$term}%", caseSensitive: false)
                    ->orWhereHas('user', function ($query) use ($term) {
                        $query->whereLike('name', "%{$term}%", caseSensitive: false)
                            ->orWhereLike('email', "%{$term}%", caseSensitive: false);
                    })
                    ->orWhereHas('product', function ($query) use ($term) {
                        $query->whereLike('name', "%{$term}%", caseSensitive: false);
                    });
            });
        }

        $paginator = $query->orderByDesc('id')->paginate($filters['per_page'] ?? 15);

        return response()->json($paginator);
    }

    /**
     * PATCH /admin/reviews/{review}/status — Admin ẩn/hiện/duyệt đánh giá.
     */
    public function moderate(ModerateReviewRequest $request, Review $review)
    {
        $updated = $this->reviews->moderate($request->user(), $review, $request->validated('status'));

        return response()->json([
            'data' => $updated,
            'message' => 'Cập nhật trạng thái kiểm duyệt thành công.',
        ]);
    }
}
