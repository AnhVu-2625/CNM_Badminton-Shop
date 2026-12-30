<?php

namespace App\Modules\Catalog\Tests\Feature;

use App\Modules\Authentication\Models\User;
use App\Modules\Catalog\Models\Brand;
use App\Modules\Catalog\Models\Category;
use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Models\ProductImage;
use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Orders\Models\Order;
use App\Modules\Orders\Models\OrderItem;
use App\Modules\ProductApprovals\Models\ProductApprovalRequest;
use App\Modules\UserManagement\Database\Seeders\RolePermissionSeeder;
use App\Modules\UserManagement\Models\Role;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class CatalogApiTest extends TestCase
{
    use RefreshDatabase;

    private array $roles = [];

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
    }

    private function role(string $name): Role
    {
        return $this->roles[$name] ??= Role::firstOrCreate(['name' => $name], ['display_name' => $name]);
    }

    private function user(string $role = 'CUSTOMER'): User
    {
        $user = User::create([
            'name' => 'User '.uniqid(),
            'email' => uniqid('u').'@example.test',
            'phone' => '0900000000',
            'password' => 'Password@123',
            'status' => 'active',
            'email_verified_at' => now(),
        ]);
        $user->roles()->attach($this->role($role)->id);

        return $user;
    }

    private function category(string $name = 'Vợt cầu lông', string $slug = 'vot-cau-long', bool $active = true): Category
    {
        return Category::create([
            'name' => $name,
            'slug' => $slug,
            'description' => 'Danh mục '.$name,
            'is_active' => $active,
        ]);
    }

    private function brand(string $name = 'Yonex', string $slug = 'yonex', bool $active = true): Brand
    {
        return Brand::create([
            'name' => $name,
            'slug' => $slug,
            'description' => 'Thương hiệu '.$name,
            'is_active' => $active,
        ]);
    }

    private function product(Category $category, ?Brand $brand = null, array $overrides = []): Product
    {
        $slug = $overrides['slug'] ?? 'san-pham-'.uniqid();

        return Product::create(array_merge([
            'category_id' => $category->id,
            'brand_id' => $brand?->id,
            'name' => 'Sản phẩm '.$slug,
            'slug' => $slug,
            'sku' => 'SKU-'.strtoupper(uniqid()),
            'short_description' => 'Mô tả ngắn',
            'description' => 'Mô tả chi tiết',
            'base_price' => 1000000,
            'status' => 'active',
            'is_featured' => false,
            'specs' => ['sport' => 'badminton', 'weight' => '85g'],
            'published_at' => now(),
        ], $overrides));
    }

    private function orderItemFor(User $user, Product $product): OrderItem
    {
        $order = Order::create([
            'code' => 'ORD-'.uniqid(),
            'user_id' => $user->id,
            'customer_name' => $user->name,
            'customer_email' => $user->email,
            'customer_phone' => '0900000000',
            'shipping_address' => ['line1' => '123 Test', 'city' => 'HCM'],
            'status' => 'completed',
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

    private function productPayload(Category $category, ?Brand $brand = null, array $overrides = []): array
    {
        return array_merge([
            'category_id' => $category->id,
            'brand_id' => $brand?->id,
            'name' => 'Vợt Yonex Test',
            'sku' => 'VOT-'.strtoupper(uniqid()),
            'short_description' => 'Vợt nhẹ dễ đánh',
            'description' => 'Mô tả đầy đủ',
            'base_price' => 2500000,
            'status' => 'active',
            'is_featured' => true,
            'specs' => ['weight' => '4U', 'balance' => 'head_heavy'],
        ], $overrides);
    }

    public function test_guest_can_browse_only_active_catalog_with_filters_sort_search_and_pagination(): void
    {
        $racket = $this->category('Vợt cầu lông', 'vot-cau-long');
        $shoes = $this->category('Giày cầu lông', 'giay-cau-long');
        $this->category('Danh mục ẩn', 'danh-muc-an', false);
        $yonex = $this->brand('Yonex', 'yonex');
        $this->brand('Hãng ẩn', 'hang-an', false);

        $featured = $this->product($racket, $yonex, [
            'name' => 'Yonex Astrox 100ZZ', 'slug' => 'yonex-astrox-100zz',
            'sku' => 'VOT-YX-100ZZ', 'base_price' => 4890000, 'is_featured' => true,
            'thumbnail' => 'products/astrox.jpg', 'published_at' => now()->subDays(1),
        ]);
        $cheaper = $this->product($racket, $yonex, [
            'name' => 'Yonex Astrox 88D', 'slug' => 'yonex-astrox-88d',
            'sku' => 'VOT-YX-88D', 'base_price' => 3500000, 'published_at' => now()->subDays(2),
        ]);
        $productImages = ProductImage::create(['product_id' => $featured->id, 'path' => 'products/astrox-1.jpg', 'is_primary' => true, 'sort_order' => 0]);
        $firstVariant = ProductVariant::create(['product_id' => $featured->id, 'sku' => 'VOT-YX-100ZZ-4U', 'name' => '4U G5', 'color' => 'Đen', 'price' => 4890000]);

        $shoe = $this->product($shoes, $yonex, [
            'name' => 'Yonex Power Cushion 65Z3', 'slug' => 'yonex-65z3',
            'sku' => 'GIAY-YX-65Z3', 'base_price' => 3290000, 'published_at' => now()->subDays(3),
        ]);
        $this->product($racket, $yonex, ['name' => 'Vợt ẩn', 'slug' => 'vot-an', 'sku' => 'VOT-AN', 'status' => 'inactive']);
        $this->product($racket, $yonex, ['name' => 'Vợt nháp', 'slug' => 'vot-nhap', 'sku' => 'VOT-NHAP', 'status' => 'draft']);

        $this->getJson('/api/v1/categories')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonMissing(['slug' => 'danh-muc-an']);
        $this->getJson('/api/v1/brands')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.slug', 'yonex');
        $this->getJson('/api/v1/shop-info')
            ->assertOk()
            ->assertJsonStructure(['data' => ['name', 'address', 'phone', 'email', 'hours']]);

        // Chỉ sản phẩm active; mặc định mới nhất trước.
        $this->getJson('/api/v1/products')
            ->assertOk()
            ->assertJsonPath('total', 3)
            ->assertJsonPath('data.0.id', $featured->id);

        // Tìm theo tên, lọc danh mục/hãng/khoảng giá/featured.
        $this->getJson('/api/v1/products?q=astrox&category=vot-cau-long&brand=yonex&min_price=3600000&max_price=5000000')
            ->assertOk()
            ->assertJsonPath('total', 1)
            ->assertJsonPath('data.0.id', $featured->id);
        $this->getJson('/api/v1/products?q=ASTROX')
            ->assertOk()
            ->assertJsonPath('total', 2);
        $this->getJson('/api/v1/products?category='.$racket->id.'&brand='.$yonex->id.'&featured=1')
            ->assertOk()
            ->assertJsonPath('total', 1)
            ->assertJsonPath('data.0.id', $featured->id);
        $this->getJson('/api/v1/products?q=khong-co-san-pham')
            ->assertOk()
            ->assertJsonPath('total', 0)
            ->assertJsonPath('data', []);

        // Sắp xếp giá tăng/giảm và tên.
        $this->getJson('/api/v1/products?sort=price_asc')
            ->assertOk()
            ->assertJsonPath('data.0.id', $shoe->id)
            ->assertJsonPath('data.1.id', $cheaper->id);
        $this->getJson('/api/v1/products?sort=price_desc')
            ->assertOk()
            ->assertJsonPath('data.0.id', $featured->id);
        $this->getJson('/api/v1/products?sort=name')
            ->assertOk()
            ->assertJsonPath('data.0.id', $featured->id);

        // Phân trang.
        $this->getJson('/api/v1/products?per_page=2&page=2')
            ->assertOk()
            ->assertJsonPath('per_page', 2)
            ->assertJsonPath('total', 3)
            ->assertJsonPath('last_page', 2)
            ->assertJsonCount(1, 'data');

        // Chi tiết theo slug: đủ biến thể, ảnh, thông số và sản phẩm liên quan active cùng danh mục.
        $this->getJson('/api/v1/products/yonex-astrox-100zz')
            ->assertOk()
            ->assertJsonPath('data.id', $featured->id)
            ->assertJsonPath('data.thumbnail', 'products/astrox.jpg')
            ->assertJsonPath('data.specs.weight', '85g')
            ->assertJsonPath('data.images.0.path', 'products/astrox-1.jpg')
            ->assertJsonPath('data.images.0.id', $productImages->id)
            ->assertJsonPath('data.variants.0.id', $firstVariant->id)
            ->assertJsonCount(1, 'data.related')
            ->assertJsonPath('data.related.0.id', $cheaper->id);

        // Sản phẩm ẩn/nháp không xem được công khai bằng slug hay id.
        $hidden = Product::where('slug', 'vot-an')->first();
        $this->getJson('/api/v1/products/vot-an')->assertNotFound();
        $this->getJson('/api/v1/products/'.$hidden->id)->assertNotFound();

        // Dữ liệu truy vấn sai bị validation.
        $this->getJson('/api/v1/products?sort=invalid&per_page=0')->assertStatus(422);
        $this->getJson('/api/v1/products?category=khong-ton-tai')->assertOk()->assertJsonPath('total', 0);
    }

    public function test_guest_and_non_admin_actors_cannot_manage_catalog(): void
    {
        $category = $this->category();
        $product = $this->product($category);

        // Khách vãng lai: 401 trên mọi API quản trị.
        $this->getJson('/api/v1/admin/products')->assertUnauthorized();
        $this->postJson('/api/v1/admin/products', $this->productPayload($category))->assertUnauthorized();
        $this->getJson('/api/v1/admin/categories')->assertUnauthorized();
        $this->postJson('/api/v1/admin/categories', ['name' => 'X'])->assertUnauthorized();
        $this->getJson('/api/v1/admin/brands')->assertUnauthorized();
        $this->getJson('/api/v1/admin/products/'.$product->id.'/images')->assertUnauthorized();

        // Khách hàng: 403 trên mọi API quản trị.
        $customer = $this->user();
        $this->actingAs($customer, 'sanctum');
        $this->getJson('/api/v1/admin/products')->assertForbidden();
        $this->postJson('/api/v1/admin/products', $this->productPayload($category))->assertForbidden();
        $this->putJson('/api/v1/admin/products/'.$product->id, ['name' => 'Hack'])->assertForbidden();
        $this->deleteJson('/api/v1/admin/products/'.$product->id)->assertForbidden();
        $this->getJson('/api/v1/admin/categories')->assertForbidden();
        $this->getJson('/api/v1/admin/brands')->assertForbidden();
        $this->postJson('/api/v1/admin/categories', ['name' => 'X'])->assertForbidden();
        $this->postJson('/api/v1/admin/brands', ['name' => 'X'])->assertForbidden();
        $this->postJson('/api/v1/admin/products/'.$product->id.'/images', ['path' => 'x.jpg'])->assertForbidden();

        // Nhân viên không quản lý danh mục/hãng/ảnh trực tiếp.
        $employee = $this->user('EMPLOYEE');
        $this->actingAs($employee, 'sanctum');
        $this->getJson('/api/v1/admin/categories')->assertForbidden();
        $this->postJson('/api/v1/admin/categories', ['name' => 'X'])->assertForbidden();
        $this->getJson('/api/v1/admin/brands')->assertForbidden();
        $this->postJson('/api/v1/admin/brands', ['name' => 'X'])->assertForbidden();
        $this->postJson('/api/v1/admin/products/'.$product->id.'/images', ['path' => 'x.jpg'])->assertForbidden();
    }

    public function test_admin_can_crud_categories_with_validation_cycle_and_product_guard(): void
    {
        $admin = $this->user('ADMIN');
        $this->actingAs($admin, 'sanctum');

        $root = $this->postJson('/api/v1/admin/categories', [
            'name' => 'Vợt Cầu Lông', 'description' => 'Mô tả', 'image' => 'categories/racket.jpg',
        ])->assertCreated()
            ->assertJsonPath('data.slug', 'vot-cau-long')
            ->assertJsonPath('data.is_active', true)
            ->json('data');

        $child = $this->postJson('/api/v1/admin/categories', [
            'name' => 'Vợt Yonex', 'slug' => 'vot-yonex', 'parent_id' => $root['id'], 'is_active' => false,
        ])->assertCreated()
            ->assertJsonPath('data.parent_id', $root['id'])
            ->assertJsonPath('data.is_active', false)
            ->json('data');

        // Trùng slug bị chặn.
        $this->postJson('/api/v1/admin/categories', ['name' => 'Trùng', 'slug' => 'vot-yonex'])
            ->assertStatus(422)->assertJsonValidationErrors('slug');
        $this->postJson('/api/v1/admin/categories', ['name' => 'Không tên hợp lệ', 'parent_id' => 999999])
            ->assertStatus(422)->assertJsonValidationErrors('parent_id');

        // Tự tạo slug duy nhất khi trùng tên.
        $this->postJson('/api/v1/admin/categories', ['name' => 'Vợt Cầu Lông'])
            ->assertCreated()->assertJsonPath('data.slug', 'vot-cau-long-2');

        // Cập nhật, chặn tự làm cha và tạo vòng lặp.
        $this->putJson('/api/v1/admin/categories/'.$root['id'], ['name' => 'Vợt chính hãng'])
            ->assertOk()->assertJsonPath('data.name', 'Vợt chính hãng');
        $this->patchJson('/api/v1/admin/categories/'.$root['id'], ['parent_id' => $root['id']])
            ->assertStatus(422)->assertJsonValidationErrors('parent_id');
        $this->patchJson('/api/v1/admin/categories/'.$root['id'], ['parent_id' => $child['id']])
            ->assertStatus(422)->assertJsonValidationErrors('parent_id');

        // Danh sách, lọc tìm kiếm và thùng rác.
        $this->getJson('/api/v1/admin/categories')
            ->assertOk()->assertJsonPath('total', 3);
        $this->getJson('/api/v1/admin/categories?q=yonex')
            ->assertOk()->assertJsonPath('total', 1)->assertJsonPath('data.0.id', $child['id']);
        $this->getJson('/api/v1/admin/categories?is_active=0')
            ->assertOk()->assertJsonPath('total', 1)->assertJsonPath('data.0.id', $child['id']);

        // Danh mục còn sản phẩm không thể xóa.
        $product = $this->product($rootCategory = Category::find($root['id']));
        $this->deleteJson('/api/v1/admin/categories/'.$root['id'])
            ->assertStatus(422)->assertJsonValidationErrors('category');
        $this->assertDatabaseHas('categories', ['id' => $root['id'], 'deleted_at' => null]);

        // Danh mục rỗng được xóa mềm; xem admin vẫn thấy trong thùng rác.
        $this->deleteJson('/api/v1/admin/categories/'.$child['id'])->assertOk();
        $this->assertSoftDeleted('categories', ['id' => $child['id']]);
        $this->getJson('/api/v1/admin/categories?only_trashed=1')
            ->assertOk()->assertJsonPath('total', 1)->assertJsonPath('data.0.id', $child['id']);
        $this->getJson('/api/v1/categories')->assertOk()->assertJsonMissing(['id' => $child['id']]);
    }

    public function test_admin_can_crud_brands_and_only_active_brands_are_public(): void
    {
        $admin = $this->user('ADMIN');
        $this->actingAs($admin, 'sanctum');

        $brand = $this->postJson('/api/v1/admin/brands', [
            'name' => 'Yonex', 'logo' => 'brands/yonex.png', 'description' => 'Nhật Bản',
        ])->assertCreated()
            ->assertJsonPath('data.slug', 'yonex')
            ->assertJsonPath('data.logo', 'brands/yonex.png')
            ->json('data');

        $this->postJson('/api/v1/admin/brands', ['name' => 'Trùng', 'slug' => 'yonex'])
            ->assertStatus(422)->assertJsonValidationErrors('slug');
        $this->postJson('/api/v1/admin/brands', ['name' => ''])
            ->assertStatus(422)->assertJsonValidationErrors('name');

        $second = $this->postJson('/api/v1/admin/brands', ['name' => 'Victor', 'is_active' => false])
            ->assertCreated()->assertJsonPath('data.slug', 'victor')->json('data');

        $this->patchJson('/api/v1/admin/brands/'.$brand['id'], ['name' => 'Yonex Việt Nam'])
            ->assertOk()->assertJsonPath('data.name', 'Yonex Việt Nam');
        $this->getJson('/api/v1/admin/brands?q=yonex')
            ->assertOk()->assertJsonPath('total', 1)->assertJsonPath('data.0.id', $brand['id']);
        $this->getJson('/api/v1/admin/brands?is_active=0')
            ->assertOk()->assertJsonPath('total', 1)->assertJsonPath('data.0.id', $second['id']);
        $this->getJson('/api/v1/brands')
            ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $brand['id']);

        // Hãng còn sản phẩm bị chặn xóa; hãng rỗng xóa được.
        $category = $this->category();
        $this->product($category, Brand::find($brand['id']));
        $this->deleteJson('/api/v1/admin/brands/'.$brand['id'])
            ->assertStatus(422)->assertJsonValidationErrors('brand');
        $this->deleteJson('/api/v1/admin/brands/'.$second['id'])->assertOk();
        $this->assertDatabaseMissing('brands', ['id' => $second['id']]);
        $this->getJson('/api/v1/brands')->assertOk()->assertJsonCount(1, 'data');
    }

    public function test_admin_can_crud_products_variants_and_images_with_sku_guards(): void
    {
        $admin = $this->user('ADMIN');
        $category = $this->category();
        $brand = $this->brand();
        $otherCategory = $this->category('Giày', 'giay-cau-long');
        $otherProduct = $this->product($otherCategory, $brand);
        $foreignVariant = ProductVariant::create(['product_id' => $otherProduct->id, 'sku' => 'FOREIGN-V', 'price' => 1000000]);

        $this->actingAs($admin, 'sanctum');

        // Tạo sản phẩm đủ biến thể + ảnh + thông số.
        $created = $this->postJson('/api/v1/admin/products', $this->productPayload($category, $brand, [
            'name' => 'Vợt Yonex Astrox 100ZZ', 'sku' => 'VOT-YX-100ZZ', 'slug' => 'yonex-astrox-100zz',
            'thumbnail' => 'products/astrox-thumb.jpg',
            'variants' => [
                ['sku' => 'VOT-YX-100ZZ-4U', 'name' => '4U G5', 'price' => 4890000, 'quantity' => 12, 'color' => 'Đen', 'weight_grams' => 83],
                ['sku' => 'VOT-YX-100ZZ-3U', 'name' => '3U G5', 'price' => 4990000, 'quantity' => 5],
            ],
            'images' => [
                ['path' => 'products/a1.jpg', 'is_primary' => true, 'sort_order' => 0],
                ['path' => 'products/a2.jpg', 'is_primary' => false, 'sort_order' => 1],
            ],
        ]))->assertCreated()
            ->assertJsonPath('data.status', 'active')
            ->assertJsonPath('data.images.0.path', 'products/a1.jpg')
            ->assertJsonPath('data.images.0.is_primary', true)
            ->assertJsonPath('data.variants.0.inventory.quantity', 12)
            ->json('data');
        $id = $created['id'];

        // SKU sản phẩm, SKU biến thể trùng hoặc biến thể của sản phẩm khác bị chặn.
        $this->postJson('/api/v1/admin/products', $this->productPayload($category, $brand, [
            'sku' => 'VOT-YX-100ZZ',
        ]))->assertStatus(422)->assertJsonValidationErrors('sku');
        $this->postJson('/api/v1/admin/products', $this->productPayload($category, $brand, [
            'variants' => [
                ['sku' => 'DUP-SKU', 'price' => 100000],
                ['sku' => 'dup-sku', 'price' => 100000],
            ],
        ]))->assertStatus(422)->assertJsonValidationErrors('variants.1.sku');
        $this->postJson('/api/v1/admin/products', $this->productPayload($category, $brand, [
            'variants' => [['sku' => 'VOT-YX-100ZZ-4U', 'price' => 100000]],
        ]))->assertStatus(422)->assertJsonValidationErrors('variants.0.sku');
        $this->postJson('/api/v1/admin/products', $this->productPayload($category, $brand, [
            'variants' => [['id' => $foreignVariant->id, 'sku' => 'X-V', 'price' => 100000]],
        ]))->assertStatus(422)->assertJsonValidationErrors('variants.0.id');
        $this->postJson('/api/v1/admin/products', $this->productPayload($category, $brand, [
            'category_id' => 999999, 'base_price' => -1, 'status' => 'unknown', 'images' => [['path' => '']],
        ]))->assertStatus(422)->assertJsonValidationErrors(['category_id', 'base_price', 'status', 'images.0.path']);

        // Tự sinh slug duy nhất khi không truyền.
        $autoSlug = $this->postJson('/api/v1/admin/products', $this->productPayload($category, $brand, [
            'name' => 'Vợt Tự Động', 'slug' => null, 'status' => 'draft', 'variants' => [],
        ]))->assertCreated()->assertJsonPath('data.slug', 'vot-tu-dong')->json('data');

        // Cập nhật: đổi status/giá, đồng bộ biến thể (giữ biến thể có id) và ảnh.
        $firstVariantId = $created['variants'][0]['id'];
        $updated = $this->patchJson('/api/v1/admin/products/'.$id, [
            'name' => 'Vợt Yonex Astrox 100ZZ Thế Hệ Mới',
            'base_price' => 4590000,
            'is_featured' => false,
            'variants' => [
                ['id' => $firstVariantId, 'sku' => 'VOT-YX-100ZZ-4U', 'name' => '4U G5', 'price' => 4700000, 'quantity' => 7],
                ['sku' => 'VOT-YX-100ZZ-G5', 'name' => '5U G6', 'price' => 4500000, 'quantity' => 3],
            ],
            'images' => [
                ['path' => 'products/new1.jpg', 'is_primary' => false, 'sort_order' => 0],
                ['path' => 'products/new2.jpg', 'is_primary' => true, 'sort_order' => 1],
            ],
        ])->assertOk()
            ->assertJsonPath('data.name', 'Vợt Yonex Astrox 100ZZ Thế Hệ Mới')
            ->assertJsonPath('data.base_price', '4590000.00')
            ->assertJsonPath('data.variants.0.id', $firstVariantId)
            ->assertJsonPath('data.variants.0.inventory.quantity', 7)
            ->assertJsonPath('data.variants.1.sku', 'VOT-YX-100ZZ-G5')
            ->assertJsonPath('data.images.0.path', 'products/new1.jpg')
            ->assertJsonPath('data.images.1.is_primary', true)
            ->json('data');
        $this->assertCount(2, $updated['variants']);
        $this->assertCount(2, $updated['images']);
        $this->assertDatabaseMissing('product_variants', ['sku' => 'VOT-YX-100ZZ-3U', 'deleted_at' => null]);

        // Không cho dùng SKU sản phẩm/biến thể của sản phẩm khác; SKU của chính sản phẩm vẫn hợp lệ.
        $this->patchJson('/api/v1/admin/products/'.$id, ['sku' => $otherProduct->sku])
            ->assertStatus(422)->assertJsonValidationErrors('sku');
        $this->patchJson('/api/v1/admin/products/'.$id, ['sku' => 'VOT-YX-100ZZ'])
            ->assertOk()->assertJsonPath('data.sku', 'VOT-YX-100ZZ');

        // CRUD ảnh qua endpoint riêng; ảnh không thuộc sản phẩm trả 404.
        $img = $this->postJson('/api/v1/admin/products/'.$id.'/images', [
            'path' => 'products/extra.jpg', 'is_primary' => true, 'sort_order' => 5,
        ])->assertCreated()
            ->assertJsonPath('data.path', 'products/extra.jpg')
            ->assertJsonPath('data.is_primary', true)
            ->json('data');
        $this->assertDatabaseHas('product_images', ['product_id' => $id, 'is_primary' => true, 'path' => 'products/extra.jpg']);
        $this->assertSame(1, ProductImage::where('product_id', $id)->where('is_primary', true)->count());

        $this->patchJson('/api/v1/admin/products/'.$id.'/images/'.$img['id'], ['path' => 'products/extra-2.jpg', 'sort_order' => 9])
            ->assertOk()->assertJsonPath('data.path', 'products/extra-2.jpg')->assertJsonPath('data.sort_order', 9);

        // Xóa ảnh chính -> tự chuyển ảnh chính sang ảnh khác.
        $this->deleteJson('/api/v1/admin/products/'.$id.'/images/'.$img['id'])->assertOk();
        $this->assertDatabaseMissing('product_images', ['id' => $img['id']]);
        $this->assertSame(1, ProductImage::where('product_id', $id)->where('is_primary', true)->count());

        // Ảnh không thuộc sản phẩm bị chặn 404.
        $foreignImage = ProductImage::where('product_id', $otherProduct->id)->first();
        if (! $foreignImage) {
            $foreignImage = ProductImage::create(['product_id' => $otherProduct->id, 'path' => 'other.jpg', 'is_primary' => true]);
        }
        $this->getJson('/api/v1/admin/products/'.$id.'/images')
            ->assertOk()->assertJsonCount(2, 'data');
        $this->deleteJson('/api/v1/admin/products/'.$id.'/images/'.$foreignImage->id)->assertNotFound();
        $this->patchJson('/api/v1/admin/products/'.$id.'/images/'.$foreignImage->id, ['path' => 'hack.jpg'])->assertNotFound();

        // Danh sách admin lọc theo q/status/category/brand.
        $this->getJson('/api/v1/admin/products?q=astrox&status=active&category_id='.$category->id.'&brand_id='.$brand->id)
            ->assertOk()->assertJsonPath('total', 1)->assertJsonPath('data.0.id', $id);
        $this->getJson('/api/v1/admin/products?status=draft')
            ->assertOk()->assertJsonPath('total', 1)->assertJsonPath('data.0.id', $autoSlug['id']);
        $this->getJson('/api/v1/admin/products/'.$id)
            ->assertOk()->assertJsonPath('data.id', $id)->assertJsonPath('data.images', fn ($images) => count($images) === 2);

        // Xóa sản phẩm chưa có đơn hàng -> xóa mềm, ẩn khỏi cửa hàng.
        $this->deleteJson('/api/v1/admin/products/'.$autoSlug['id'])->assertOk();
        $this->assertSoftDeleted('products', ['id' => $autoSlug['id']]);
        $this->getJson('/api/v1/products/vot-tu-dong')->assertNotFound();
    }

    public function test_product_with_order_history_is_deactivated_instead_of_hard_deleted(): void
    {
        $admin = $this->user('ADMIN');
        $customer = $this->user();
        $category = $this->category();
        $product = $this->product($category, null, ['slug' => 'vot-da-ban', 'sku' => 'VOT-DA-BAN']);
        $this->orderItemFor($customer, $product);

        $this->actingAs($admin, 'sanctum');
        $this->deleteJson('/api/v1/admin/products/'.$product->id)
            ->assertOk()
            ->assertJsonPath('data.status', 'inactive');

        $fresh = Product::withTrashed()->find($product->id);
        $this->assertNotNull($fresh);
        $this->assertFalse($fresh->trashed());
        $this->assertSame('inactive', $fresh->status);
        $this->assertDatabaseHas('products', ['id' => $product->id, 'status' => 'inactive', 'deleted_at' => null]);
        $this->getJson('/api/v1/products/vot-da-ban')->assertNotFound();
        $this->getJson('/api/v1/products')->assertOk()->assertJsonPath('total', 0);
    }

    public function test_employee_cannot_bypass_approval_flow_for_catalog_changes(): void
    {
        $employee = $this->user('EMPLOYEE');
        $admin = $this->user('ADMIN');
        $category = $this->category();
        $brand = $this->brand();
        $product = $this->product($category, $brand, ['name' => 'Sản phẩm gốc', 'sku' => 'SP-GOC']);
        $product->variants()->create(['sku' => 'SP-GOC-A', 'price' => 1000000, 'is_active' => true]);

        $this->actingAs($employee, 'sanctum');

        // Nhân viên xem được danh sách/sản phẩm quản trị nhưng thao tác ghi tạo yêu cầu chờ duyệt.
        $this->getJson('/api/v1/admin/products')->assertOk()->assertJsonPath('total', 1);
        $this->getJson('/api/v1/admin/products/'.$product->id)->assertOk();

        $create = $this->postJson('/api/v1/admin/products', array_diff_key($this->productPayload($category, $brand, [
            'name' => 'Nhân viên đề xuất', 'sku' => 'SP-DE-XUAT', 'reason' => 'Đề xuất mới', 'variants' => [['sku' => 'SP-DE-XUAT-A', 'price' => 1000000]],
        ]), ['status' => true, 'is_featured' => true]))->assertStatus(202)->assertJsonPath('data.type', 'create')->json('data');
        $this->assertDatabaseMissing('products', ['sku' => 'SP-DE-XUAT']);
        $this->assertDatabaseHas('product_approval_requests', [
            'id' => $create['id'], 'type' => 'create', 'status' => 'pending', 'submitted_by' => $employee->id,
        ]);

        $update = $this->putJson('/api/v1/admin/products/'.$product->id, [
            'reason' => 'Sửa tên', 'name' => 'Tên nhân viên muốn đổi', 'base_price' => 123000,
        ])->assertStatus(202)->assertJsonPath('data.type', 'update')->json('data');
        $this->assertSame('Sản phẩm gốc', $product->fresh()->name);
        $this->assertSame('1000000.00', number_format((float) $product->fresh()->base_price, 2, '.', ''));

        $delete = $this->deleteJson('/api/v1/admin/products/'.$product->id, ['reason' => 'Ngừng bán'])
            ->assertStatus(202)->assertJsonPath('data.type', 'delete')->json('data');
        $this->assertDatabaseHas('products', ['id' => $product->id, 'deleted_at' => null]);
        $this->assertSame(3, ProductApprovalRequest::where('submitted_by', $employee->id)->count());
        $this->assertSame([$create['id'], $update['id'], $delete['id']], ProductApprovalRequest::where('submitted_by', $employee->id)->orderBy('id')->pluck('id')->all());

        // Nhân viên không được tự duyệt yêu cầu của chính mình.
        $this->postJson('/api/v1/admin/product-approvals/'.$create['id'].'/approve')->assertForbidden();
        $this->assertDatabaseMissing('products', ['sku' => 'SP-DE-XUAT']);

        // Admin duyệt yêu cầu create -> sản phẩm xuất hiện.
        $this->actingAs($admin, 'sanctum');
        $this->postJson('/api/v1/admin/product-approvals/'.$create['id'].'/approve')->assertOk();
        $this->assertDatabaseHas('products', ['sku' => 'SP-DE-XUAT', 'status' => 'active']);
        $this->getJson('/api/v1/products/'.Product::where('sku', 'SP-DE-XUAT')->value('slug'))->assertOk()->assertJsonPath('data.sku', 'SP-DE-XUAT');
    }

    public function test_catalog_seeder_enriches_existing_demo_products_with_specs_and_gallery(): void
    {
        $this->seed();
        $productsBefore = Product::count();
        $imagesBefore = ProductImage::count();
        $this->seed();

        $racket = Product::where('slug', 'yonex-astrox-100zz')->firstOrFail();
        $this->assertSame('racket', $racket->specs['category'] ?? null);
        $this->assertStringContainsString('Head Heavy', (string) ($racket->specs['balance'] ?? ''));
        $this->assertStringStartsWith('https://cdn.shopvnb.com/', (string) $racket->thumbnail);
        $this->assertSame(2, ProductImage::where('product_id', $racket->id)->count());
        $this->assertSame(1, ProductImage::where('product_id', $racket->id)->where('is_primary', true)->count());

        $shoe = Product::where('slug', 'yonex-shb-65z3')->firstOrFail();
        $this->assertSame('shoes', $shoe->specs['category'] ?? null);
        $this->assertStringContainsString('Power Cushion+', (string) ($shoe->specs['midsole'] ?? ''));
        $this->assertStringStartsWith('https://cdn.shopvnb.com/', (string) $shoe->thumbnail);
        $this->assertSame(2, ProductImage::where('product_id', $shoe->id)->count());

        // Sản phẩm bổ sung (Arcsaber 11 Pro, Nanoflare 700 Pro, Halbertec 8000, BG65) có mặt đầy đủ, không còn placeholder.
        $this->assertNotNull(Product::where('slug', 'yonex-arcsaber-11-pro')->first());
        $this->assertNotNull(Product::where('slug', 'yonex-nanoflare-700-pro')->first());
        $this->assertNotNull(Product::where('slug', 'lining-halbertec-8000')->first());
        $this->assertNotNull(Product::where('slug', 'yonex-bg65')->first());
        $this->assertSame(0, ProductImage::where('path', 'like', 'products/placeholder-%')->count());

        // Seed lặp lại không nhân đôi ảnh/sản phẩm (ít nhất 15 sản phẩm thật & 24 ảnh khớp model, mỗi SP TV5 duy nhất 1 ảnh chính).
        $this->assertGreaterThanOrEqual(15, $productsBefore);
        $this->assertSame($productsBefore, Product::count());
        $this->assertGreaterThanOrEqual(24, $imagesBefore);
        $this->assertSame($imagesBefore, ProductImage::count());
        $this->assertGreaterThanOrEqual(15, ProductImage::where('is_primary', true)->count());

        // Reseed trên DB cũ phải dọn ảnh CDN seed cũ & placeholder nhưng giữ nguyên ảnh /storage/... do Admin upload.
        ProductImage::create([
            'product_id' => $racket->id,
            'path' => 'https://cdn.shopvnb.com/uploads/gallery/stale-old-seed-image.webp',
            'is_primary' => false,
            'sort_order' => 98,
        ]);
        ProductImage::create([
            'product_id' => $racket->id,
            'path' => '/storage/products/admin-custom-upload.jpg',
            'is_primary' => false,
            'sort_order' => 99,
        ]);

        $this->seed();

        $this->assertDatabaseMissing('product_images', [
            'product_id' => $racket->id,
            'path' => 'https://cdn.shopvnb.com/uploads/gallery/stale-old-seed-image.webp',
        ]);
        $this->assertDatabaseHas('product_images', [
            'product_id' => $racket->id,
            'path' => '/storage/products/admin-custom-upload.jpg',
        ]);
        $this->assertSame(1, ProductImage::where('product_id', $racket->id)->where('is_primary', true)->count());
    }

    public function test_public_catalog_hides_inactive_variants_and_orders_primary_image_first(): void
    {
        $category = $this->category();
        $brand = $this->brand();
        $product = $this->product($category, $brand, ['slug' => 'vot-bien-the', 'sku' => 'VOT-BT']);

        $activeVariant = ProductVariant::create([
            'product_id' => $product->id, 'sku' => 'VOT-BT-4U', 'name' => '4U Active', 'price' => 2500000, 'is_active' => true,
        ]);
        ProductVariant::create([
            'product_id' => $product->id, 'sku' => 'VOT-BT-3U-OFF', 'name' => '3U Hidden', 'price' => 2600000, 'is_active' => false,
        ]);

        ProductImage::create(['product_id' => $product->id, 'path' => '/storage/products/second.jpg', 'is_primary' => false, 'sort_order' => 0]);
        ProductImage::create(['product_id' => $product->id, 'path' => '/storage/products/main.jpg', 'is_primary' => true, 'sort_order' => 5]);

        $this->getJson('/api/v1/products/vot-bien-the')
            ->assertOk()
            ->assertJsonCount(1, 'data.variants')
            ->assertJsonPath('data.variants.0.id', $activeVariant->id)
            ->assertJsonPath('data.images.0.path', '/storage/products/main.jpg')
            ->assertJsonPath('data.images.0.is_primary', true);

        $this->getJson('/api/v1/products?q=VOT-BT')
            ->assertOk()
            ->assertJsonCount(1, 'data.0.variants')
            ->assertJsonPath('data.0.variants.0.sku', 'VOT-BT-4U')
            ->assertJsonPath('data.0.images.0.path', '/storage/products/main.jpg');
    }

    public function test_admin_can_upload_product_image_file_and_draft_has_null_published_at(): void
    {
        Storage::fake('public');
        $admin = $this->user('ADMIN');
        $category = $this->category();
        $brand = $this->brand();

        $this->actingAs($admin, 'sanctum');

        $draft = $this->postJson('/api/v1/admin/products', $this->productPayload($category, $brand, [
            'name' => 'Vợt Bản Nháp', 'sku' => 'VOT-DRAFT', 'slug' => 'vot-ban-nhap', 'status' => 'draft',
        ]))->assertCreated()->json('data');
        $this->assertNull($draft['published_at']);

        // Upload ảnh file thật (multipart/form-data) thay vì chỉ nhập URL.
        $file = UploadedFile::fake()->createWithContent(
            'racket.png',
            base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a8b8AAAAASUVORK5CYII=')
        );
        $uploaded = $this->post('/api/v1/admin/products/'.$draft['id'].'/images', [
            'file' => $file,
            'is_primary' => true,
        ], ['Accept' => 'application/json'])
            ->assertCreated()
            ->assertJsonPath('data.is_primary', true)
            ->json('data');

        $this->assertStringStartsWith('/storage/products/'.$draft['id'].'/', $uploaded['path']);
        $relative = substr($uploaded['path'], strlen('/storage/'));
        Storage::disk('public')->assertExists($relative);
        $this->assertSame($uploaded['path'], Product::find($draft['id'])->thumbnail);

        // Không có cả file lẫn path -> 422.
        $this->postJson('/api/v1/admin/products/'.$draft['id'].'/images', [])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['path', 'file']);

        // Xóa ảnh upload -> xóa luôn file lưu trên disk public.
        $this->deleteJson('/api/v1/admin/products/'.$draft['id'].'/images/'.$uploaded['id'])->assertOk();
        Storage::disk('public')->assertMissing($relative);
    }

    public function test_sku_is_case_insensitively_unique_across_products_and_variants_and_trashed_categories_are_blocked(): void
    {
        $admin = $this->user('ADMIN');
        $category = $this->category();
        $brand = $this->brand();
        $this->actingAs($admin, 'sanctum');

        $created = $this->postJson('/api/v1/admin/products', $this->productPayload($category, $brand, [
            'name' => 'Vợt Unique Test',
            'sku' => 'ABC-123',
            'slug' => 'vot-unique-test',
            'variants' => [
                ['sku' => 'VAR-ABC', 'name' => '4U', 'price' => 2000000, 'quantity' => 5],
            ],
        ]))->assertCreated()->json('data');

        // Trùng SKU sản phẩm khác hoa/thường -> 422.
        $this->postJson('/api/v1/admin/products', $this->productPayload($category, $brand, [
            'name' => 'Vợt Trùng Hoa Thường',
            'sku' => 'abc-123',
            'slug' => 'vot-trung-ht',
            'variants' => [['sku' => 'VAR-NEW-1', 'name' => '4U', 'price' => 2000000]],
        ]))->assertStatus(422)->assertJsonValidationErrors('sku');

        // Trùng SKU sản phẩm với SKU biến thể đã có -> 422.
        $this->postJson('/api/v1/admin/products', $this->productPayload($category, $brand, [
            'name' => 'Vợt Trùng Biến Thể',
            'sku' => 'var-abc',
            'slug' => 'vot-trung-var',
            'variants' => [['sku' => 'VAR-NEW-2', 'name' => '4U', 'price' => 2000000]],
        ]))->assertStatus(422)->assertJsonValidationErrors('sku');

        // Trùng SKU biến thể với biến thể khác hoa/thường -> 422.
        $this->postJson('/api/v1/admin/products', $this->productPayload($category, $brand, [
            'name' => 'Vợt Trùng Var HT',
            'sku' => 'XYZ-999',
            'slug' => 'vot-trung-var-ht',
            'variants' => [['sku' => 'var-abc', 'name' => '4U', 'price' => 2000000]],
        ]))->assertStatus(422)->assertJsonValidationErrors('variants.0.sku');

        // PATCH sản phẩm đổi SKU thành SKU biến thể của chính nó -> 422.
        $this->patchJson('/api/v1/admin/products/'.$created['id'], ['sku' => 'VAR-ABC'])
            ->assertStatus(422)->assertJsonValidationErrors('sku');

        // Danh mục bị xóa mềm: con của nó được gỡ parent_id, không cho gán làm parent/category mới.
        $parent = Category::create(['name' => 'Cha Tạm', 'slug' => 'cha-tam', 'is_active' => true]);
        $child = Category::create(['name' => 'Con Tạm', 'slug' => 'con-tam', 'parent_id' => $parent->id, 'is_active' => true]);
        $this->deleteJson('/api/v1/admin/categories/'.$parent->id)->assertOk();
        $this->assertNull($child->fresh()->parent_id);

        $this->postJson('/api/v1/admin/categories', [
            'name' => 'Con Mới', 'parent_id' => $parent->id,
        ])->assertStatus(422)->assertJsonValidationErrors('parent_id');

        $this->patchJson('/api/v1/admin/categories/'.$child->id, [
            'parent_id' => $parent->id,
        ])->assertStatus(422)->assertJsonValidationErrors('parent_id');

        $this->postJson('/api/v1/admin/products', $this->productPayload($parent, $brand, [
            'name' => 'Vợt DM Xóa', 'sku' => 'VOT-DM-XOA', 'slug' => 'vot-dm-xoa',
            'variants' => [['sku' => 'VOT-DM-XOA-4U', 'name' => '4U', 'price' => 1500000]],
        ]))->assertStatus(422)->assertJsonValidationErrors('category_id');
    }

    public function test_replace_images_cleans_orphan_files_syncs_thumbnail_and_patch_variants_preserves_hidden_flag(): void
    {
        Storage::fake('public');
        $admin = $this->user('ADMIN');
        $category = $this->category();
        $brand = $this->brand();
        $this->actingAs($admin, 'sanctum');

        $created = $this->postJson('/api/v1/admin/products', $this->productPayload($category, $brand, [
            'name' => 'Vợt Bảo Toàn Biến Thể',
            'sku' => 'VOT-PRESERVE',
            'slug' => 'vot-preserve',
            'variants' => [
                ['sku' => 'VOT-PRESERVE-4U', 'name' => '4U', 'price' => 2500000, 'color' => 'Đỏ', 'grip_size' => 'G5', 'is_active' => false, 'quantity' => 5],
            ],
        ]))->assertCreated()->json('data');

        $variantId = $created['variants'][0]['id'];

        // Upload ảnh thật -> tạo file trên disk public và đồng bộ thumbnail.
        $file = UploadedFile::fake()->createWithContent(
            'old.png',
            base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a8b8AAAAASUVORK5CYII=')
        );
        $uploaded = $this->post('/api/v1/admin/products/'.$created['id'].'/images', [
            'file' => $file,
            'is_primary' => true,
        ], ['Accept' => 'application/json'])->assertCreated()->json('data');
        $oldRel = substr($uploaded['path'], strlen('/storage/'));
        Storage::disk('public')->assertExists($oldRel);

        // PATCH product thay images + cập nhật variant mà KHÔNG gửi is_active/color/grip_size:
        // 1) file cũ trên disk phải bị xóa & thumbnail đổi sang ảnh mới;
        // 2) variant cũ vẫn giữ nguyên is_active=false, color='Đỏ', grip_size='G5'.
        $this->patchJson('/api/v1/admin/products/'.$created['id'], [
            'images' => [
                ['path' => 'https://cdn.shopvnb.com/uploads/gallery/new.webp', 'is_primary' => true, 'sort_order' => 0],
            ],
            'variants' => [
                ['id' => $variantId, 'sku' => 'VOT-PRESERVE-4U', 'price' => 2600000, 'quantity' => 8],
            ],
        ])->assertOk();

        Storage::disk('public')->assertMissing($oldRel);
        $freshProduct = Product::findOrFail($created['id']);
        $this->assertSame('https://cdn.shopvnb.com/uploads/gallery/new.webp', $freshProduct->thumbnail);

        $freshVariant = ProductVariant::findOrFail($variantId);
        $this->assertFalse((bool) $freshVariant->is_active);
        $this->assertSame('Đỏ', $freshVariant->color);
        $this->assertSame('G5', $freshVariant->grip_size);

        // Xóa mềm danh mục cha cũng phải gỡ parent_id của danh mục con đã xóa mềm.
        $pCat = Category::create(['name' => 'Cha Xóa', 'slug' => 'cha-xoa', 'is_active' => true]);
        $cCat = Category::create(['name' => 'Con Xóa', 'slug' => 'con-xoa', 'parent_id' => $pCat->id, 'is_active' => true]);
        $cCat->delete();
        $this->deleteJson('/api/v1/admin/categories/'.$pCat->id)->assertOk();
        $this->assertNull(Category::withTrashed()->find($cCat->id)->parent_id);
    }

    public function test_admin_can_upload_and_delete_product_video_without_breaking_image_thumbnail(): void
    {
        Storage::fake('public');
        $admin = $this->user('ADMIN');
        $category = $this->category();
        $brand = $this->brand();
        $this->actingAs($admin, 'sanctum');

        $product = $this->postJson('/api/v1/admin/products', $this->productPayload($category, $brand, [
            'name' => 'Vợt Demo Video',
            'sku' => 'VOT-VIDEO-1',
            'slug' => 'vot-demo-video',
            'variants' => [['sku' => 'VOT-VIDEO-1-4U', 'name' => '4U', 'price' => 2900000, 'quantity' => 6]],
        ]))->assertCreated()->json('data');

        // Upload ảnh chính trước.
        $png = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a8b8AAAAASUVORK5CYII=');
        $img = $this->post('/api/v1/admin/products/'.$product['id'].'/images', [
            'file' => UploadedFile::fake()->createWithContent('cover.png', $png),
            'is_primary' => true,
        ], ['Accept' => 'application/json'])->assertCreated()->json('data');

        // Upload video MP4 (kể cả khi gửi is_primary=true, BE giữ ảnh tĩnh làm thumbnail để card không vỡ).
        $mp4 = UploadedFile::fake()->create('review-clip.mp4', 512, 'video/mp4');
        $vid = $this->post('/api/v1/admin/products/'.$product['id'].'/images', [
            'file' => $mp4,
            'is_primary' => true,
        ], ['Accept' => 'application/json'])
            ->assertCreated()
            ->assertJsonPath('data.is_primary', false)
            ->json('data');

        $this->assertStringStartsWith('/storage/products/'.$product['id'].'/', $vid['path']);
        $this->assertStringEndsWith('.mp4', strtolower($vid['path']));
        $vidRel = substr($vid['path'], strlen('/storage/'));
        Storage::disk('public')->assertExists($vidRel);
        $this->assertSame($img['path'], Product::findOrFail($product['id'])->thumbnail);

        // Chặn tệp không hợp lệ (.exe).
        $this->post('/api/v1/admin/products/'.$product['id'].'/images', [
            'file' => UploadedFile::fake()->create('malware.exe', 10, 'application/x-msdownload'),
        ], ['Accept' => 'application/json'])->assertStatus(422)->assertJsonValidationErrors('file');

        // Xóa ảnh chính khi chỉ còn lại video -> thumbnail về null thay vì trỏ sang .mp4.
        $this->deleteJson('/api/v1/admin/products/'.$product['id'].'/images/'.$img['id'])->assertOk();
        $this->assertNull(Product::findOrFail($product['id'])->thumbnail);

        // Xóa video -> xóa luôn tệp .mp4 trên disk public.
        $this->deleteJson('/api/v1/admin/products/'.$product['id'].'/images/'.$vid['id'])->assertOk();
        Storage::disk('public')->assertMissing($vidRel);
    }
}
