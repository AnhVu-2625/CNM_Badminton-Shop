<?php

namespace App\Modules\Reviews\Tests\Feature;

use App\Modules\Authentication\Models\User;
use App\Modules\Catalog\Models\Brand;
use App\Modules\Catalog\Models\Category;
use App\Modules\Catalog\Models\Product;
use App\Modules\Orders\Models\Order;
use App\Modules\Orders\Models\OrderItem;
use App\Modules\Reviews\Models\Review;
use App\Modules\UserManagement\Models\Role;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class ReviewPolicyTest extends TestCase
{
    use RefreshDatabase;

    private array $roles = [];

    private function role(string $name): Role
    {
        return $this->roles[$name] ??= Role::create(['name' => $name, 'display_name' => $name]);
    }

    private function user(string $role = 'CUSTOMER', array $attributes = []): User
    {
        $user = User::create(array_merge([
            'name' => 'User '.uniqid(),
            'email' => uniqid('u').'@example.test',
            'phone' => '0900000000',
            'password' => 'Password@123',
            'status' => 'active',
            'email_verified_at' => now(),
        ], $attributes));
        $user->roles()->attach($this->role($role)->id);

        return $user;
    }

    private function product(string $status = 'active', string $slug = 'vot-test'): Product
    {
        $category = Category::firstOrCreate(['slug' => 'vot-cau-long'], ['name' => 'Vợt cầu lông', 'is_active' => true]);
        $brand = Brand::firstOrCreate(['slug' => 'yonex'], ['name' => 'Yonex', 'is_active' => true]);

        return Product::create([
            'category_id' => $category->id,
            'brand_id' => $brand->id,
            'name' => 'Vợt '.$slug,
            'slug' => $slug,
            'sku' => 'SKU-'.strtoupper($slug),
            'base_price' => 1000000,
            'status' => $status,
        ]);
    }

    private function orderItem(User $user, Product $product, string $status = 'completed', ?string $code = null): OrderItem
    {
        $order = Order::create([
            'code' => $code ?? 'ORD-'.uniqid(),
            'user_id' => $user->id,
            'customer_name' => $user->name,
            'customer_email' => $user->email,
            'customer_phone' => '0900000000',
            'shipping_address' => ['line1' => '123 Test', 'city' => 'HCM'],
            'status' => $status,
            'payment_status' => 'paid',
            'payment_method' => 'cod',
            'subtotal' => 1000000,
            'total' => 1000000,
            'placed_at' => now()->subDay(),
        ]);

        return OrderItem::create([
            'order_id' => $order->id,
            'product_id' => $product->id,
            'product_name' => $product->name,
            'sku' => 'ITEM-'.uniqid(),
            'quantity' => 1,
            'unit_price' => 1000000,
            'line_total' => 1000000,
        ]);
    }

    private function review(User $user, OrderItem $item, array $overrides = []): Review
    {
        return Review::create(array_merge([
            'user_id' => $user->id,
            'product_id' => $item->product_id,
            'order_item_id' => $item->id,
            'rating' => 5,
            'content' => 'Tốt',
            'images' => [],
            'status' => 'approved',
        ], $overrides));
    }

    public function test_guest_sees_only_approved_reviews_and_rating_summary(): void
    {
        $product = $this->product();
        $customer = $this->user();
        $item1 = $this->orderItem($customer, $product, 'completed', 'ORD-A');
        $item2 = $this->orderItem($customer, $product, 'completed', 'ORD-B');
        $item3 = $this->orderItem($customer, $product, 'completed', 'ORD-C');
        $this->review($customer, $item1, ['rating' => 5, 'content' => 'Rất tốt', 'status' => 'approved']);
        $this->review($customer, $item2, ['rating' => 1, 'content' => 'Bị ẩn', 'status' => 'hidden']);
        $this->review($customer, $item3, ['rating' => 2, 'content' => 'Chờ duyệt', 'status' => 'pending']);

        $this->getJson("/api/v1/products/{$product->slug}/reviews")
            ->assertOk()
            ->assertJsonPath('total', 1)
            ->assertJsonPath('data.0.content', 'Rất tốt')
            ->assertJsonPath('summary.average', 5)
            ->assertJsonPath('summary.count', 1)
            ->assertJsonPath('summary.distribution.5', 1)
            ->assertJsonPath('summary.distribution.1', 0);

        $this->getJson('/api/v1/products/'.$product->id.'/reviews')
            ->assertOk()
            ->assertJsonPath('total', 1);

        // Chi tiết sản phẩm công khai cũng không được lộ đánh giá ẩn/chờ duyệt.
        $this->getJson("/api/v1/products/{$product->slug}")
            ->assertOk()
            ->assertJsonCount(1, 'data.reviews')
            ->assertJsonPath('data.reviews.0.content', 'Rất tốt')
            ->assertJsonPath('data.rating_summary.count', 1)
            ->assertJsonPath('data.rating_summary.average', 5);
    }

    public function test_inactive_or_missing_product_reviews_return_not_found(): void
    {
        $inactive = $this->product('inactive', 'vot-an');
        $this->getJson("/api/v1/products/{$inactive->slug}/reviews")->assertNotFound();
        $this->getJson("/api/v1/products/{$inactive->id}/reviews")->assertNotFound();
        $this->getJson('/api/v1/products/khong-ton-tai/reviews')->assertNotFound();
    }

    public function test_guest_cannot_write_or_moderate_reviews(): void
    {
        $product = $this->product();
        $customer = $this->user();
        $item = $this->orderItem($customer, $product);
        $review = $this->review($customer, $item);

        $this->postJson('/api/v1/reviews', [
            'order_item_id' => $item->id,
            'product_id' => $product->id,
            'rating' => 5,
        ])->assertUnauthorized();
        $this->getJson('/api/v1/reviews/mine')->assertUnauthorized();
        $this->getJson('/api/v1/reviews/eligible')->assertUnauthorized();
        $this->putJson("/api/v1/reviews/{$review->id}", ['rating' => 4])->assertUnauthorized();
        $this->deleteJson("/api/v1/reviews/{$review->id}")->assertUnauthorized();
        $this->getJson('/api/v1/admin/reviews')->assertUnauthorized();
        $this->patchJson("/api/v1/admin/reviews/{$review->id}/status", ['status' => 'hidden'])->assertUnauthorized();
    }

    public function test_customer_can_review_only_own_completed_order_items_with_valid_data(): void
    {
        $product = $this->product();
        $otherProduct = $this->product('active', 'giay-test');
        $customer = $this->user();
        $other = $this->user();
        $completed = $this->orderItem($customer, $product, 'completed', 'ORD-DONE');
        $pending = $this->orderItem($customer, $otherProduct, 'pending', 'ORD-WAIT');
        $otherItem = $this->orderItem($other, $product, 'completed', 'ORD-OTHER');

        $this->actingAs($customer, 'sanctum');

        // Đơn chưa hoàn thành bị chặn.
        $this->postJson('/api/v1/reviews', [
            'order_item_id' => $pending->id,
            'product_id' => $otherProduct->id,
            'rating' => 5,
        ])->assertStatus(422)->assertJsonValidationErrors('order_item_id');

        // Đơn người khác bị chặn.
        $this->postJson('/api/v1/reviews', [
            'order_item_id' => $otherItem->id,
            'product_id' => $product->id,
            'rating' => 5,
        ])->assertForbidden();

        // Sản phẩm không khớp dòng đơn bị chặn.
        $this->postJson('/api/v1/reviews', [
            'order_item_id' => $completed->id,
            'product_id' => $otherProduct->id,
            'rating' => 5,
        ])->assertStatus(422)->assertJsonValidationErrors('product_id');

        // Dữ liệu không hợp lệ.
        $this->postJson('/api/v1/reviews', [
            'order_item_id' => $completed->id,
            'product_id' => $product->id,
            'rating' => 6,
            'images' => ['a', 'b', 'c', 'd', 'e', 'f'],
        ])->assertStatus(422)->assertJsonValidationErrors(['rating', 'images']);

        // Hợp lệ.
        $this->postJson('/api/v1/reviews', [
            'order_item_id' => $completed->id,
            'product_id' => $product->id,
            'rating' => 4,
            'content' => 'Vợt ổn định',
            'images' => ['reviews/anh-1.jpg'],
        ])->assertCreated()
            ->assertJsonPath('data.rating', 4)
            ->assertJsonPath('data.status', 'approved')
            ->assertJsonPath('data.images.0', 'reviews/anh-1.jpg');

        // Chống đánh giá trùng cùng dòng đơn.
        $this->postJson('/api/v1/reviews', [
            'order_item_id' => $completed->id,
            'product_id' => $product->id,
            'rating' => 5,
        ])->assertStatus(422)->assertJsonValidationErrors('order_item_id');

        $this->assertSame(1, Review::where('order_item_id', $completed->id)->count());
    }

    public function test_customer_can_only_edit_or_delete_own_review_and_edit_publishes_immediately(): void
    {
        $product = $this->product();
        $owner = $this->user();
        $other = $this->user();
        $admin = $this->user('ADMIN');
        $item = $this->orderItem($owner, $product);
        $review = $this->review($owner, $item, ['status' => 'approved', 'rating' => 5, 'content' => 'Ban đầu']);

        $this->actingAs($other, 'sanctum');
        $this->putJson("/api/v1/reviews/{$review->id}", ['rating' => 1])->assertForbidden();
        $this->deleteJson("/api/v1/reviews/{$review->id}")->assertForbidden();

        $this->actingAs($owner, 'sanctum');
        $this->putJson("/api/v1/reviews/{$review->id}", [
            'rating' => 3,
            'content' => 'Đã sửa nội dung',
            'images' => ['reviews/edited.jpg'],
        ])->assertOk()
            ->assertJsonPath('data.rating', 3)
            ->assertJsonPath('data.content', 'Đã sửa nội dung')
            ->assertJsonPath('data.status', 'approved')
            ->assertJsonPath('data.images.0', 'reviews/edited.jpg');

        // Sửa đánh giá hiển thị ngay công khai trên trang sản phẩm, không cần chờ duyệt.
        $this->getJson("/api/v1/products/{$product->slug}/reviews")
            ->assertOk()
            ->assertJsonPath('total', 1)
            ->assertJsonPath('summary.average', 3)
            ->assertJsonPath('data.0.content', 'Đã sửa nội dung');

        // Admin ẩn: không công khai, tổng điểm không tính.
        $this->actingAs($admin, 'sanctum');
        $this->patchJson("/api/v1/admin/reviews/{$review->id}/status", ['status' => 'hidden'])
            ->assertOk()->assertJsonPath('data.status', 'hidden');
        $this->getJson("/api/v1/products/{$product->slug}/reviews")
            ->assertOk()->assertJsonPath('total', 0)->assertJsonPath('summary.count', 0);

        // Admin mở hiển thị lại được bình thường.
        $this->patchJson("/api/v1/admin/reviews/{$review->id}/status", ['status' => 'approved'])
            ->assertOk()->assertJsonPath('data.status', 'approved');
        $this->getJson("/api/v1/products/{$product->slug}/reviews")
            ->assertOk()->assertJsonPath('total', 1)->assertJsonPath('summary.average', 3);

        // Admin ẩn lại rồi chủ sở hữu sửa đánh giá đang ẩn thì vẫn giữ ẩn, không tự mở khóa vi phạm.
        $this->patchJson("/api/v1/admin/reviews/{$review->id}/status", ['status' => 'hidden'])
            ->assertOk()->assertJsonPath('data.status', 'hidden');
        $this->actingAs($owner, 'sanctum');
        $this->patchJson("/api/v1/reviews/{$review->id}", ['content' => 'Sửa khi đang ẩn'])
            ->assertOk()->assertJsonPath('data.status', 'hidden');

        // Chủ sở hữu xóa được đánh giá của mình.
        $this->deleteJson("/api/v1/reviews/{$review->id}")->assertOk();
        $this->assertDatabaseMissing('reviews', ['id' => $review->id]);
    }

    public function test_eligible_and_mine_only_show_current_users_data(): void
    {
        $product = $this->product();
        $otherProduct = $this->product('active', 'balo-test');
        $customer = $this->user();
        $other = $this->user();
        $reviewedItem = $this->orderItem($customer, $product, 'completed', 'ORD-1');
        $eligibleItem = $this->orderItem($customer, $otherProduct, 'completed', 'ORD-2');
        $pendingItem = $this->orderItem($customer, $product, 'pending', 'ORD-3');
        $otherItem = $this->orderItem($other, $product, 'completed', 'ORD-4');
        $mine = $this->review($customer, $reviewedItem, ['status' => 'hidden']);
        $this->review($other, $otherItem, ['status' => 'approved']);

        $this->actingAs($other, 'sanctum');
        $this->getJson('/api/v1/reviews/eligible')
            ->assertOk()
            ->assertJsonCount(0, 'data');

        $this->actingAs($customer, 'sanctum');
        $this->getJson('/api/v1/reviews/eligible')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $eligibleItem->id)
            ->assertJsonPath('data.0.product.id', $otherProduct->id);

        $this->getJson('/api/v1/reviews/mine')
            ->assertOk()
            ->assertJsonPath('total', 1)
            ->assertJsonPath('data.0.id', $mine->id)
            ->assertJsonPath('data.0.status', 'hidden');
    }

    public function test_employee_cannot_moderate_and_admin_can_filter_and_moderate_reviews(): void
    {
        $product = $this->product();
        $otherProduct = $this->product('active', 'phu-kien');
        $customer = $this->user();
        $employee = $this->user('EMPLOYEE');
        $admin = $this->user('ADMIN');
        $r1 = $this->review($customer, $this->orderItem($customer, $product, 'completed', 'ORD-1'), ['rating' => 5, 'status' => 'approved', 'content' => 'Hay']);
        $r2 = $this->review($customer, $this->orderItem($customer, $product, 'completed', 'ORD-2'), ['rating' => 2, 'status' => 'hidden', 'content' => 'Không phù hợp']);
        $r3 = $this->review($customer, $this->orderItem($customer, $otherProduct, 'completed', 'ORD-3'), ['rating' => 4, 'status' => 'pending', 'content' => 'Chờ duyệt']);

        // Nhân viên không được kiểm duyệt/xem trang admin reviews.
        $this->actingAs($employee, 'sanctum');
        $this->getJson('/api/v1/admin/reviews')->assertForbidden();
        $this->patchJson("/api/v1/admin/reviews/{$r1->id}/status", ['status' => 'hidden'])->assertForbidden();
        $this->putJson("/api/v1/reviews/{$r1->id}", ['rating' => 1])->assertForbidden();

        // Khách hàng không được vào trang admin reviews.
        $this->actingAs($customer, 'sanctum');
        $this->getJson('/api/v1/admin/reviews')->assertForbidden();

        $this->actingAs($admin, 'sanctum');
        $this->getJson('/api/v1/admin/reviews')
            ->assertOk()
            ->assertJsonPath('total', 3);

        $this->getJson('/api/v1/admin/reviews?status=hidden')
            ->assertOk()->assertJsonPath('total', 1)->assertJsonPath('data.0.id', $r2->id);

        $this->getJson('/api/v1/admin/reviews?rating=4')
            ->assertOk()->assertJsonPath('total', 1)->assertJsonPath('data.0.id', $r3->id);

        $this->getJson('/api/v1/admin/reviews?product_id='.$otherProduct->id)
            ->assertOk()->assertJsonPath('total', 1)->assertJsonPath('data.0.id', $r3->id);

        $this->getJson('/api/v1/admin/reviews?q=ph%C3%B9')
            ->assertOk()->assertJsonPath('total', 1)->assertJsonPath('data.0.id', $r2->id);

        $this->getJson('/api/v1/admin/reviews?per_page=1')
            ->assertOk()->assertJsonPath('per_page', 1)->assertJsonPath('last_page', 3);

        $this->patchJson("/api/v1/admin/reviews/{$r3->id}/status", ['status' => 'approved'])
            ->assertOk()->assertJsonPath('data.status', 'approved');
        $this->patchJson("/api/v1/admin/reviews/{$r3->id}/status", ['status' => 'deleted'])
            ->assertStatus(422)->assertJsonValidationErrors('status');

        // Khách công khai thấy r1 + r3 đã duyệt; r2 hidden của sản phẩm đầu không được lộ.
        $this->getJson("/api/v1/products/{$product->slug}/reviews")
            ->assertOk()->assertJsonPath('total', 1)->assertJsonPath('summary.count', 1);
        $this->getJson("/api/v1/products/{$otherProduct->slug}/reviews")
            ->assertOk()->assertJsonPath('total', 1)->assertJsonPath('data.0.id', $r3->id);

        // Admin xóa đánh giá được; khách thường xóa đánh giá người khác thì không.
        $this->deleteJson("/api/v1/reviews/{$r2->id}")->assertOk();
        $this->assertDatabaseMissing('reviews', ['id' => $r2->id]);
    }

    public function test_noop_update_including_empty_images_keeps_approved_status_and_admin_searches_by_product_name(): void
    {
        $product = $this->product('active', 'vot-astrox-99');
        $customer = $this->user();
        $admin = $this->user('ADMIN');
        $item = $this->orderItem($customer, $product, 'completed', 'ORD-NOOP');

        $this->actingAs($customer, 'sanctum');
        $created = $this->postJson('/api/v1/reviews', [
            'order_item_id' => $item->id,
            'product_id' => $product->id,
            'rating' => 5,
            'content' => 'Đánh rất tốt',
        ])->assertCreated()->json('data');

        // Gửi PATCH không đổi nội dung và images: [] -> vẫn giữ approved, message không báo "chờ kiểm duyệt lại".
        $noop = $this->patchJson('/api/v1/reviews/'.$created['id'], [
            'rating' => 5,
            'content' => 'Đánh rất tốt',
            'images' => [],
        ])->assertOk()
            ->assertJsonPath('data.status', 'approved')
            ->assertJsonPath('message', 'Đã cập nhật đánh giá.');
        $this->assertStringNotContainsString('chờ kiểm duyệt lại', (string) $noop->json('message'));

        // Admin tìm theo tên sản phẩm không phân biệt hoa/thường.
        $this->actingAs($admin, 'sanctum');
        $this->getJson('/api/v1/admin/reviews?q=ASTROX-99')
            ->assertOk()
            ->assertJsonPath('total', 1)
            ->assertJsonPath('data.0.id', $created['id']);
    }

    public function test_authenticated_customer_can_upload_review_image_and_public_reviews_support_star_and_image_filters(): void
    {
        Storage::fake('public');
        $product = $this->product('active', 'vot-shopee-review');
        $c1 = $this->user();
        $c2 = $this->user();
        $i1 = $this->orderItem($c1, $product, 'completed', 'ORD-REV-IMG-1');
        $i2 = $this->orderItem($c2, $product, 'completed', 'ORD-REV-IMG-2');

        // Khách chưa đăng nhập bị chặn upload ảnh đánh giá.
        $png = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==');
        $file = UploadedFile::fake()->createWithContent('review-photo.png', $png);
        $this->post('/api/v1/reviews/images', ['image' => $file], ['Accept' => 'application/json'])
            ->assertUnauthorized();

        // Khách đăng nhập upload ảnh thật -> nhận path /storage/reviews/... và lưu thật trên disk public.
        $this->actingAs($c1, 'sanctum');
        $up = $this->post('/api/v1/reviews/images', [
            'image' => UploadedFile::fake()->createWithContent('review-photo.png', $png),
        ], ['Accept' => 'application/json'])->assertCreated();

        $uploadedPath = (string) $up->json('data.path');
        $this->assertStringStartsWith('/storage/reviews/', $uploadedPath);
        Storage::disk('public')->assertExists(ltrim(str_replace('/storage/', '', $uploadedPath), '/'));

        // Tạo 1 đánh giá 5 sao có ảnh và 1 đánh giá 4 sao không ảnh.
        $this->postJson('/api/v1/reviews', [
            'order_item_id' => $i1->id,
            'product_id' => $product->id,
            'rating' => 5,
            'content' => 'Vợt đẹp y hình!',
            'images' => [$uploadedPath],
        ])->assertCreated();

        $this->actingAs($c2, 'sanctum');
        $this->postJson('/api/v1/reviews', [
            'order_item_id' => $i2->id,
            'product_id' => $product->id,
            'rating' => 4,
            'content' => 'Tạm ổn',
            'images' => [],
        ])->assertCreated();

        // Công khai kiểm tra summary.with_images_count = 1, lọc rating=4 và lọc has_images=1.
        $all = $this->getJson("/api/v1/products/{$product->slug}/reviews")
            ->assertOk()
            ->assertJsonPath('total', 2)
            ->assertJsonPath('summary.count', 2)
            ->assertJsonPath('summary.with_images_count', 1);

        $onlyImages = $this->getJson("/api/v1/products/{$product->slug}/reviews?has_images=1")
            ->assertOk()
            ->assertJsonPath('total', 1)
            ->assertJsonPath('data.0.rating', 5);
        $this->assertSame($uploadedPath, $onlyImages->json('data.0.images.0'));

        $onlyFour = $this->getJson("/api/v1/products/{$product->slug}/reviews?rating=4")
            ->assertOk()
            ->assertJsonPath('total', 1)
            ->assertJsonPath('data.0.rating', 4);
        $this->assertSame('Tạm ổn', $onlyFour->json('data.0.content'));
    }

    public function test_authenticated_customer_can_upload_review_video_and_attach_to_review(): void
    {
        Storage::fake('public');
        $product = $this->product('active', 'vot-review-video');
        $customer = $this->user();
        $item = $this->orderItem($customer, $product, 'completed', 'ORD-REV-VID-1');

        $this->actingAs($customer, 'sanctum');

        $videoFile = UploadedFile::fake()->create('unbox-racket.mp4', 1024, 'video/mp4');
        $up = $this->post('/api/v1/reviews/images', [
            'image' => $videoFile,
        ], ['Accept' => 'application/json'])
            ->assertCreated()
            ->assertJsonPath('data.kind', 'video');

        $videoPath = (string) $up->json('data.path');
        $this->assertStringStartsWith('/storage/reviews/', $videoPath);
        $this->assertStringEndsWith('.mp4', strtolower($videoPath));
        Storage::disk('public')->assertExists(ltrim(str_replace('/storage/', '', $videoPath), '/'));

        // Từ chối định dạng nguy hiểm.
        $this->post('/api/v1/reviews/images', [
            'image' => UploadedFile::fake()->create('script.php', 12, 'application/x-php'),
        ], ['Accept' => 'application/json'])->assertStatus(422)->assertJsonValidationErrors('image');

        // Gắn video vào đánh giá -> xuất hiện ở danh sách công khai và được tính vào bộ lọc có ảnh/video.
        $this->postJson('/api/v1/reviews', [
            'order_item_id' => $item->id,
            'product_id' => $product->id,
            'rating' => 5,
            'content' => 'Quay clip đập cầu test vợt thực tế, đánh rất đã tay!',
            'images' => [$videoPath],
        ])->assertCreated()
            ->assertJsonPath('data.status', 'approved')
            ->assertJsonPath('data.images.0', $videoPath);

        $this->getJson("/api/v1/products/{$product->slug}/reviews?has_images=1")
            ->assertOk()
            ->assertJsonPath('total', 1)
            ->assertJsonPath('summary.with_images_count', 1)
            ->assertJsonPath('data.0.images.0', $videoPath);
    }
}
