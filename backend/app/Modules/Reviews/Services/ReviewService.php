<?php

namespace App\Modules\Reviews\Services;

use App\Modules\Authentication\Models\User;
use App\Modules\Catalog\Models\Product;
use App\Modules\Orders\Models\OrderItem;
use App\Modules\Reviews\Models\Review;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class ReviewService
{
    /**
     * Tóm tắt điểm đánh giá công khai: chỉ tính các đánh giá đã được duyệt.
     */
    public function summary(int $productId): array
    {
        $rows = Review::query()
            ->where('product_id', $productId)
            ->where('status', 'approved')
            ->selectRaw('rating, count(*) as total')
            ->groupBy('rating')
            ->pluck('total', 'rating');

        $distribution = [];
        $count = 0;
        $sum = 0;
        for ($star = 1; $star <= 5; $star++) {
            $n = (int) ($rows[$star] ?? $rows[(string) $star] ?? 0);
            $distribution[(string) $star] = $n;
            $count += $n;
            $sum += $n * $star;
        }

        $withImagesCount = Review::query()
            ->where('product_id', $productId)
            ->where('status', 'approved')
            ->whereNotNull('images')
            ->get(['images'])
            ->filter(fn (Review $r) => is_array($r->images) && count($r->images) > 0)
            ->count();

        return [
            'average' => $count > 0 ? round($sum / $count, 2) : 0.0,
            'count' => $count,
            'with_images_count' => $withImagesCount,
            'distribution' => $distribution,
        ];
    }

    /**
     * Danh sách sản phẩm trong đơn đã hoàn thành của user chưa được đánh giá.
     */
    public function eligibleItems(User $user)
    {
        $reviewedItemIds = Review::where('user_id', $user->id)
            ->whereNotNull('order_item_id')
            ->pluck('order_item_id')
            ->all();

        return OrderItem::query()
            ->with([
                'order:id,code,status,user_id,placed_at,confirmed_at',
                'product:id,name,slug,thumbnail,base_price,status',
                'variant:id,product_id,sku,name,color,size',
            ])
            ->whereHas('order', function ($query) use ($user) {
                $query->where('user_id', $user->id)->where('status', 'completed');
            })
            ->whereNotIn('id', $reviewedItemIds)
            ->orderByDesc('id')
            ->get();
    }

    public function create(User $user, array $data): Review
    {
        $item = OrderItem::with('order')->find($data['order_item_id']);
        if (! $item || ! $item->order) {
            throw ValidationException::withMessages([
                'order_item_id' => ['Không tìm thấy sản phẩm trong đơn hàng.'],
            ]);
        }

        if ((int) $item->order->user_id !== (int) $user->id) {
            throw new AuthorizationException('Bạn chỉ có thể đánh giá sản phẩm thuộc đơn hàng của mình.');
        }

        if ($item->order->status !== 'completed') {
            throw ValidationException::withMessages([
                'order_item_id' => ['Chỉ có thể đánh giá sản phẩm trong đơn hàng đã hoàn thành.'],
            ]);
        }

        if ((int) $item->product_id !== (int) $data['product_id']) {
            throw ValidationException::withMessages([
                'product_id' => ['Sản phẩm không khớp với dòng sản phẩm trong đơn hàng.'],
            ]);
        }

        $duplicate = Review::where('user_id', $user->id)
            ->where('order_item_id', $item->id)
            ->exists();
        if ($duplicate) {
            throw ValidationException::withMessages([
                'order_item_id' => ['Bạn đã đánh giá sản phẩm này trong đơn hàng rồi.'],
            ]);
        }

        try {
            $review = DB::transaction(fn () => Review::create([
                'user_id' => $user->id,
                'product_id' => (int) $data['product_id'],
                'order_item_id' => $item->id,
                'rating' => (int) $data['rating'],
                'content' => $data['content'] ?? null,
                'images' => array_values(is_array($data['images'] ?? null) ? $data['images'] : []),
                'status' => 'approved',
            ]));
        } catch (UniqueConstraintViolationException $e) {
            throw ValidationException::withMessages([
                'order_item_id' => ['Bạn đã đánh giá sản phẩm này trong đơn hàng rồi.'],
            ]);
        }

        return $review->load(['product:id,name,slug,thumbnail', 'user:id,name']);
    }

    public function update(User $user, Review $review, array $data): Review
    {
        if ((int) $review->user_id !== (int) $user->id) {
            throw new AuthorizationException('Bạn chỉ được sửa đánh giá của chính mình.');
        }

        $changes = [];
        foreach (['rating', 'content', 'images'] as $field) {
            if (! array_key_exists($field, $data)) {
                continue;
            }
            if ($field === 'rating') {
                $new = (int) $data[$field];
                $current = (int) $review->rating;
            } elseif ($field === 'images') {
                $new = array_values(is_array($data[$field]) ? $data[$field] : []);
                $current = array_values(is_array($review->images) ? $review->images : []);
            } else {
                $new = $data[$field];
                $current = $review->content;
            }
            if ($new !== $current) {
                $changes[$field] = $new;
            }
        }

        if ($changes === []) {
            return $review->load(['product:id,name,slug,thumbnail', 'user:id,name']);
        }

        // Đánh giá khách hàng tự hiển thị công khai ngay khi tạo hoặc chỉnh sửa (không cần chờ duyệt).
        // Chỉ giữ nguyên 'hidden' nếu quản trị viên đã chủ động ẩn do vi phạm.
        $changes['status'] = $review->status === 'hidden' ? 'hidden' : 'approved';
        $review->update($changes);

        return $review->fresh()->load(['product:id,name,slug,thumbnail', 'user:id,name']);
    }

    public function delete(User $user, Review $review): void
    {
        if ((int) $review->user_id !== (int) $user->id && ! $user->hasRole('ADMIN')) {
            throw new AuthorizationException('Bạn chỉ được xóa đánh giá của chính mình.');
        }

        $review->delete();
    }

    public function moderate(User $user, Review $review, string $status): Review
    {
        if (! $user->hasRole('ADMIN')) {
            throw new AuthorizationException('Chỉ quản trị viên mới được kiểm duyệt đánh giá.');
        }

        $review->update(['status' => $status]);

        return $review->fresh()->load(['product:id,name,slug,thumbnail', 'user:id,name,email', 'orderItem.order:id,code,status']);
    }

    public function publicProductOrFail(string $value): Product
    {
        $query = Product::query()->where('status', 'active');
        $product = $query->where(function ($query) use ($value) {
            $query->where('slug', $value);
            if (filter_var($value, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]) !== false) {
                $query->orWhereKey((int) $value);
            }
        })->first();

        if (! $product) {
            abort(404);
        }

        return $product;
    }
}
