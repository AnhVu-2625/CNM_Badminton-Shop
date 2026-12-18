<?php

namespace Database\Seeders;

use App\Models\Wishlist;
use App\Modules\Authentication\Models\CustomerProfile;
use App\Modules\Authentication\Models\User;
use App\Modules\Catalog\Models\Brand;
use App\Modules\Catalog\Models\Category;
use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Models\ProductImage;
use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Inventory\Models\Inventory;
use App\Modules\Orders\Models\Order;
use App\Modules\Orders\Models\OrderItem;
use App\Modules\Promotions\Models\Coupon;
use App\Modules\Promotions\Models\Promotion;
use App\Modules\UserManagement\Models\Role;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class DemoDataSeeder extends Seeder
{
    public function run(): void
    {
        $admin = User::firstOrCreate(['email' => 'admin@badminton.local'], [
            'name' => 'Admin Shop', 'username' => 'admin', 'phone' => '0900000001', 'password' => Hash::make('Password@123'), 'status' => 'active', 'email_verified_at' => now(),
        ]);
        $staff = User::firstOrCreate(['email' => 'staff@badminton.local'], [
            'name' => 'Nhân viên Bán Hàng', 'username' => 'staff', 'phone' => '0900000002', 'password' => Hash::make('Password@123'), 'status' => 'active', 'email_verified_at' => now(),
        ]);
        $customer = User::firstOrCreate(['email' => 'customer@badminton.local'], [
            'name' => 'Khách Hàng Demo', 'username' => 'customer', 'phone' => '0900000003', 'password' => Hash::make('Password@123'), 'status' => 'active', 'email_verified_at' => now(),
        ]);

        $admin->roles()->sync([Role::where('name', 'ADMIN')->value('id')]);
        $staff->roles()->sync([Role::where('name', 'EMPLOYEE')->value('id')]);
        $customer->roles()->sync([Role::where('name', 'CUSTOMER')->value('id')]);
        CustomerProfile::firstOrCreate(['user_id' => $customer->id], ['gender' => 'other']);
        Wishlist::firstOrCreate(['user_id' => $customer->id]);

        $cats = collect([
            ['Vợt cầu lông', 'vot-cau-long'], ['Giày cầu lông', 'giay-cau-long'], ['Quả cầu lông', 'qua-cau-long'], ['Áo quần thể thao', 'ao-quan-the-thao'], ['Balo/Túi vợt', 'balo-tui-vot'], ['Phụ kiện', 'phu-kien'],
        ])->map(fn ($c) => Category::firstOrCreate(['slug' => $c[1]], ['name' => $c[0], 'is_active' => true]));

        $brands = collect([
            ['Yonex', 'yonex'], ['Victor', 'victor'], ['Li-Ning', 'lining'], ['Mizuno', 'mizuno'],
        ])->map(fn ($b) => Brand::firstOrCreate(['slug' => $b[1]], ['name' => $b[0], 'is_active' => true]));

        $products = [
            ['Yonex Astrox 100ZZ', 'yonex-astrox-100zz', 'VOT-YX-100ZZ', 'vot-cau-long', 'yonex', 4890000, 'Vợt tấn công đầu nặng cho người chơi trình độ cao.', 'Vợt carbon cao cấp, trợ lực smash mạnh.', true, [['4U G5', 4690000, 10, 'Đen/Vàng'], ['3U G5', 4890000, 6, 'Kurenai']]],
            ['Victor Auraspeed 90K', 'victor-auraspeed-90k', 'VOT-VC-90K', 'vot-cau-long', 'victor', 3990000, 'Vợt tốc độ, kiểm soát cầu nhanh.', 'Phù hợp lối đánh phản tạt.', true, [['4U G5', 3890000, 12, 'Xanh đen'], ['3U G5', 3990000, 8, 'Đỏ đen']]],
            ['Li-Ning Axforce 80', 'lining-axforce-80', 'VOT-LN-AF80', 'vot-cau-long', 'lining', 3590000, 'Cân bằng công thủ, dễ làm quen.', 'Khung ổn định, hỗ trợ lực.', true, [['4U G5', 3490000, 15, 'Đen'], ['5U G6', 3390000, 9, 'Trắng']]],
            ['Yonex Power Cushion 65Z3', 'yonex-shb-65z3', 'GIAY-YX-65Z3', 'giay-cau-long', 'yonex', 3290000, 'Giày ổn định, ôm chân, giảm chấn tốt.', 'Dòng giày thi đấu phổ biến.', true, [['40', 3290000, 10, null], ['41', 3290000, 10, null], ['42', 3290000, 7, null]]],
            ['Victor A970NitroLite', 'victor-a970nl', 'GIAY-VC-A970', 'giay-cau-long', 'victor', 2790000, 'Giày nhẹ, thoáng khí.', 'Êm chân khi di chuyển.', false, [['40', 2790000, 8, null], ['41', 2790000, 8, null], ['42', 2790000, 5, null]]],
            ['Mizuno Wave Fang 2', 'mizuno-wave-fang-2', 'GIAY-MZ-WF2', 'giay-cau-long', 'mizuno', 2890000, 'Đệm Wave hỗ trợ bật nhảy.', 'Bám sân tốt.', false, [['41', 2890000, 6, null], ['42', 2890000, 6, null]]],
            ['Ống cầu Yonex AS-30', 'yonex-as30', 'CAU-YX-AS30', 'qua-cau-long', 'yonex', 920000, 'Cầu lông thi đấu độ bền cao.', 'Ổn định đường bay.', true, [['Ống 12 quả', 920000, 30, 'Trắng']]],
            ['Ống cầu Victor Master Ace', 'victor-master-ace', 'CAU-VC-MA', 'qua-cau-long', 'victor', 560000, 'Cầu tập luyện/thi đấu phong trào.', 'Giá hợp lý.', false, [['Ống 12 quả', 560000, 40, 'Trắng']]],
            ['Áo Yonex Tournament', 'yonex-tournament-tee', 'AO-YX-TM', 'ao-quan-the-thao', 'yonex', 590000, 'Áo thi đấu thoáng mát.', 'Chất liệu thấm hút mồ hôi.', false, [['M', 590000, 20, 'Xanh'], ['L', 590000, 18, 'Đỏ']]],
            ['Balo Victor BR9212', 'victor-br9212', 'BALO-VC-9212', 'balo-tui-vot', 'victor', 1190000, 'Balo đựng vợt tiện dụng.', 'Nhiều ngăn chứa.', false, [['One Size', 1190000, 12, 'Đen']]],
            ['Quấn cán Yonex AC102EX', 'yonex-ac102ex', 'PK-YX-AC102', 'phu-kien', 'yonex', 120000, 'Quấn cán chống trượt.', 'Độ bám tốt.', false, [['One Size', 120000, 100, 'Đen']]],
        ];

        foreach ($products as $p) {
            $category = Category::where('slug', $p[3])->first();
            $brand = Brand::where('slug', $p[4])->first();
            $product = Product::updateOrCreate(['slug' => $p[1]], [
                'category_id' => $category->id, 'brand_id' => $brand->id, 'name' => $p[0], 'sku' => $p[2],
                'short_description' => $p[6], 'description' => $p[7], 'base_price' => $p[5], 'status' => 'active',
                'is_featured' => $p[8], 'thumbnail' => null, 'specs' => ['sport' => 'badminton'],
                'created_by' => $admin->id, 'approved_by' => $admin->id, 'published_at' => now(),
            ]);
            foreach ($p[9] as $i => $v) {
                $variant = ProductVariant::updateOrCreate(['sku' => $product->sku.'-'.Str::slug($v[0])], [
                    'product_id' => $product->id, 'name' => $v[0], 'price' => $v[1], 'is_active' => true, 'size' => str_contains($p[3], 'giay') ? $v[0] : null, 'color' => $v[3],
                ]);
                Inventory::updateOrCreate(['variant_id' => $variant->id], ['quantity' => $v[2], 'min_stock' => 5, 'updated_by' => $admin->id]);
            }
            ProductImage::firstOrCreate(['product_id' => $product->id, 'is_primary' => true], ['path' => 'products/placeholder-'.$product->id.'.jpg', 'sort_order' => 0]);
        }

        $promo = Promotion::firstOrCreate(['name' => 'Chào khách mới'], ['type' => 'percent', 'value' => 10, 'starts_at' => now()->subDay(), 'ends_at' => now()->addMonths(3), 'is_active' => true, 'min_order_amount' => 500000, 'usage_limit' => 500]);
        Coupon::firstOrCreate(['code' => 'BADMINTON10'], ['promotion_id' => $promo->id, 'is_active' => true, 'usage_limit' => 200]);

        $variant = ProductVariant::first();
        $order = Order::firstOrCreate(['code' => 'ORD-DEMO-0001'], [
            'user_id' => $customer->id, 'customer_name' => $customer->name, 'customer_email' => $customer->email, 'customer_phone' => $customer->phone,
            'shipping_address' => ['line1' => '123 Nguyễn Văn Linh', 'city' => 'TP.HCM'], 'status' => 'completed', 'payment_status' => 'paid', 'payment_method' => 'cod',
            'subtotal' => $variant->price, 'discount_amount' => 0, 'shipping_fee' => 0, 'total' => $variant->price, 'source' => 'online', 'placed_at' => now()->subDays(2), 'confirmed_at' => now()->subDays(2),
        ]);
        OrderItem::firstOrCreate(['order_id' => $order->id, 'variant_id' => $variant->id], [
            'product_id' => $variant->product_id, 'product_name' => $variant->product->name, 'variant_name' => $variant->name, 'sku' => $variant->sku, 'quantity' => 1, 'unit_price' => $variant->price, 'line_total' => $variant->price,
        ]);
    }
}
