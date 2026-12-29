<?php

namespace App\Modules\Catalog\Database\Seeders;

use App\Modules\Catalog\Models\Brand;
use App\Modules\Catalog\Models\Category;
use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Models\ProductImage;
use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Inventory\Models\Inventory;
use Illuminate\Database\Seeder;

class ModuleSeeder extends Seeder
{
    /**
     * Nạp dữ liệu thật cho Catalog (M02 — module độc lập của TV5):
     * thông tin, thông số kỹ thuật và hình ảnh thật khớp đúng từng model
     * từ nguồn ShopVNB & Victor Global (Yonex, Victor, Li-Ning, Mizuno),
     * thay thế hoàn toàn ảnh placeholder.
     */
    public function run(): void
    {
        $this->enrichTaxonomies();

        $catalogUpdates = [
            'yonex-astrox-100zz' => [
                'short_description' => 'Vợt tấn công đầu nặng dòng Astrox cao cấp của Yonex (Kurenai), đũa Extra Slim Shaft siêu cứng cho smash uy lực.',
                'description' => 'Yonex Astrox 100ZZ (bản Kurenai) tích hợp công nghệ Rotational Generator System, Namd toàn thân và Hyper Slim Shaft giúp tối ưu lực đập cầu cắm và phục hồi khung nhanh. Phù hợp người chơi trình độ khá – chuyên nghiệp có lực cổ tay khỏe.',
                'specs' => [
                    'sport' => 'badminton',
                    'category' => 'racket',
                    'level' => 'advanced',
                    'weight_class' => '4U (83g) / 3U (88g)',
                    'balance' => 'Đầu nặng (~301mm, Head Heavy)',
                    'flex' => 'Siêu cứng (Extra Stiff)',
                    'shaft' => 'HM Graphite + Namd + Black Micro Core',
                    'max_tension' => '28 lbs (4U) / 29 lbs (3U)',
                    'playing_style' => 'Tấn công mạnh mẽ, smash cắm cuối sân',
                ],
                'images' => [
                    'https://cdn.shopvnb.com/uploads/san_pham/vot-cau-long-yonex-astrox-100zz-kurenai-do-new-2021-5.webp',
                    'https://cdn.shopvnb.com/uploads/san_pham/vot-cau-long-yonex-astrox-100zz-kurenai-do-new-2021-4.webp',
                ],
            ],
            'victor-auraspeed-90k' => [
                'short_description' => 'Vợt tốc độ cao cấp Victor Auraspeed 90K (ARS-90K II / Metallic), khung khí động học giúp phản tạt nhanh và kiểm soát cầu linh hoạt.',
                'description' => 'Victor Auraspeed 90K ứng dụng công nghệ Nano Fortify TR+, Hard Cored Technology và Dynamic-Sword giúp tốc độ vung vợt thanh thoát, tì đè trên lưới hiệu quả mà vẫn giữ độ đầm chắc trong từng pha cầu.',
                'specs' => [
                    'sport' => 'badminton',
                    'category' => 'racket',
                    'level' => 'intermediate',
                    'weight_class' => '4U (83g) / 3U (88g)',
                    'balance' => 'Cân bằng (~295mm, Even Balance)',
                    'flex' => 'Trung bình cứng (Medium Stiff)',
                    'shaft' => 'High Resilience Modulus Graphite + Pyrofil',
                    'max_tension' => '30 lbs',
                    'playing_style' => 'Công thủ toàn diện, thiên tốc độ & phản tạt',
                ],
                'images' => [
                    'https://cdn.shopvnb.com/uploads/san_pham/vot-cau-long-victor-ars-90k-ii_1742864225.jpg',
                    'https://cdn.shopvnb.com/uploads/san_pham/vot-cau-long-victor-ars-90k-metallic_1743216145.jpg',
                ],
            ],
            'lining-axforce-80' => [
                'short_description' => 'Vợt công thủ mạnh mẽ dòng Axforce của Li-Ning, khung Box Wing Frame ổn định và hỗ trợ lực tốt.',
                'description' => 'Li-Ning Axforce 80 sử dụng vật liệu Superb Carbon kết hợp hệ thống hấp thụ chấn HDF Shock Absorption giúp giảm rung cổ tay, dễ làm quen với người chơi phong trào nâng cao ưa thích lối đánh tấn công chủ động.',
                'specs' => [
                    'sport' => 'badminton',
                    'category' => 'racket',
                    'level' => 'beginner',
                    'weight_class' => '4U (83g) / 5U (78g)',
                    'balance' => 'Hơi nặng đầu (~300mm)',
                    'flex' => 'Trung bình (Medium)',
                    'shaft' => 'Superb Carbon + FRTP Tech (6.6mm)',
                    'max_tension' => '30 lbs (4U) / 29 lbs (5U)',
                    'playing_style' => 'Toàn diện thiên công, trợ lực dễ làm quen',
                ],
                'images' => [
                    'https://cdn.shopvnb.com/uploads/san_pham/vot-cau-long-lining-axforce-80-chinh-hang-2.webp',
                    'https://cdn.shopvnb.com/uploads/san_pham/vot-cau-long-lining-axforce-80-chinh-hang-1.webp',
                ],
            ],
            'yonex-shb-65z3' => [
                'short_description' => 'Giày cầu lông toàn diện Yonex SHB 65Z3 tích hợp đệm Power Cushion+ êm ái và đế Radial Blade Sole bám sân.',
                'description' => 'Yonex Power Cushion 65Z3 (bản Slim / Wide) là dòng giày thi đấu biểu tượng nhờ cấu trúc Seamless Upper ôm chân tự nhiên, đệm Power Cushion+ hấp thụ chấn động tối đa và đế Radial Blade Sole chống trượt đa hướng trên sân thảm/gỗ.',
                'specs' => [
                    'sport' => 'badminton',
                    'category' => 'shoes',
                    'upper' => 'Da tổng hợp Synthetic Leather + lưới Double Raschel Mesh',
                    'midsole' => 'Power Cushion+ & Feather Bounce Foam',
                    'outsole' => 'Cao su Radial Blade Sole chống trượt',
                    'size_range' => 'EU 40 - 42',
                    'court' => 'Sân thảm PVC / Sân gỗ trong nhà',
                    'color' => 'Trắng / Đen / Xanh',
                ],
                'images' => [
                    'https://cdn.shopvnb.com/uploads/san_pham/giay-cau-long-yonex-65z3-slim_1741396950.webp',
                    'https://cdn.shopvnb.com/uploads/san_pham/giay-cau-long-yonex-65z3-wide_1741397103.webp',
                ],
            ],
            'victor-a970nl' => [
                'short_description' => 'Giày cầu lông Victor A970 NitroLite (A970-NL A) siêu nhẹ, đàn hồi tốt và bảo vệ cổ chân khi đổi hướng gấp.',
                'description' => 'Victor A970 NitroLite (A970-NL A chính hãng) sử dụng công nghệ đế giữa NitroLite siêu nhẹ cho phản hồi bật nhảy nhạy bén, kết hợp thân Microfiber PU bền bỉ và lớp đế VSR Anti-Slip bám sân cao.',
                'specs' => [
                    'sport' => 'badminton',
                    'category' => 'shoes',
                    'upper' => 'Microfiber PU Leather + V-Tough + Double Mesh',
                    'midsole' => 'NitroLite Foam + TPU + Carbon Power',
                    'outsole' => 'Cao su VSR Anti-Slip Rubber đa hướng',
                    'size_range' => 'EU 40 - 42',
                    'court' => 'Sân trong nhà',
                    'color' => 'Trắng (A970-NL A)',
                ],
                'images' => [
                    'https://cdn.shopvnb.com/uploads/gallery/giay-cau-long-victor-a970-nl-a-chinh-hang_1761591584.webp',
                ],
            ],
            'mizuno-wave-fang-2' => [
                'short_description' => 'Giày cầu lông Mizuno Wave Fang 2 (71GA231351) Nhật Bản, công nghệ Mizuno Wave ổn định cổ chân và bật nhảy êm ái.',
                'description' => 'Mizuno Wave Fang 2 (mã 71GA231351 Trắng Xanh) trang bị tấm sóng Mizuno Wave phân tán lực tiếp đất kết hợp đệm Mizuno Enerzy và đế XG Rubber bám sân vượt trội, cực kỳ phù hợp người chơi thiên về sức bền và độ ổn định.',
                'specs' => [
                    'sport' => 'badminton',
                    'category' => 'shoes',
                    'upper' => 'Da nhân tạo tổng hợp + lưới thoáng khí',
                    'midsole' => 'Mizuno Wave + Mizuno Enerzy',
                    'outsole' => 'Cao su XG Rubber bám sân cao',
                    'size_range' => 'EU 41 - 42',
                    'court' => 'Sân trong nhà',
                    'color' => 'Trắng / Xanh (71GA231351)',
                ],
                'images' => [
                    'https://cdn.shopvnb.com/uploads/gallery/giay-cau-long-mizuno-wave-fang-2-trang-xanh-chinh-hang-71ga231351_1773713100.webp',
                    'https://cdn.shopvnb.com/uploads/gallery/giay-cau-long-mizuno-wave-fang-2-trang-xanh-chinh-hang-71ga231351-1_1773713106.webp',
                ],
            ],
            'yonex-as30' => [
                'short_description' => 'Ống cầu lông Yonex Aerosensa 30 (12 quả) làm từ 16 lông cánh ngỗng tuyển chọn chuẩn thi đấu quốc tế.',
                'description' => 'Yonex Aerosensa 30 (AS-30) là dòng cầu lông cao cấp đạt chuẩn thi đấu BWF với 16 lông cánh ngỗng tự nhiên và đế gỗ sồi bọc nhựa, đảm bảo quỹ đạo bay ổn định và độ bền vượt trội.',
                'specs' => [
                    'sport' => 'badminton',
                    'category' => 'shuttlecock',
                    'material' => '16 lông cánh ngỗng tự nhiên + đế gỗ sồi',
                    'pack' => 'Ống 12 quả',
                    'speed' => 'Tốc độ 77 (tiêu chuẩn Việt Nam)',
                ],
                'images' => [
                    'https://cdn.shopvnb.com/uploads/san_pham/ong-cau-long-yonex-as30-1.webp',
                ],
            ],
            'victor-master-ace' => [
                'short_description' => 'Ống cầu lông thi đấu BWF Victor Master Ace (12 quả), lông cánh ngỗng cao cấp, đường bay cực chuẩn và bền lông.',
                'description' => 'Victor Master Ace là dòng quả cầu lông cao cấp đạt chuẩn thi đấu quốc tế của Victor, tuyển chọn lông ngỗng loại 1 kết hợp đế gỗ bần nguyên khối giúp quỹ đạo bay ổn định trong suốt trận đấu.',
                'specs' => [
                    'sport' => 'badminton',
                    'category' => 'shuttlecock',
                    'material' => 'Lông cánh ngỗng loại 1 + đế bần nguyên khối',
                    'pack' => 'Ống 12 quả',
                    'speed' => 'Tốc độ 77',
                ],
                'images' => [
                    'https://dkjulgymkya8y.cloudfront.net/victor/en_us/product-1451_0_20230419163841.webp',
                ],
            ],
            'yonex-tournament-tee' => [
                'name' => 'Áo Yonex Tournament TRM3144',
                'short_description' => 'Áo cầu lông thi đấu Yonex TRM3144 TW2 chất liệu VeryCOOL thoáng khí, thấm hút mồ hôi và co giãn 4 chiều.',
                'description' => 'Áo Yonex Tournament TRM3144 TW2 (Trắng / Xanh Aruba Blue) ứng dụng công nghệ vải VeryCOOL giúp hạ nhiệt cơ thể, chống tia UV và hạn chế tĩnh điện, mang lại sự thoải mái tối đa suốt trận đấu.',
                'specs' => [
                    'sport' => 'badminton',
                    'category' => 'apparel',
                    'material' => '100% Polyester công nghệ VeryCOOL',
                    'size_range' => 'M / L',
                    'color' => 'Trắng / Xanh Aruba Blue',
                ],
                'images' => [
                    'https://cdn.shopvnb.com/uploads/gallery/ao-cau-long-yonex-trm3144-tw2-white-chinh-hang_1794942393.webp',
                    'https://cdn.shopvnb.com/uploads/gallery/ao-cau-long-yonex-trm3144-tw2-aruba-blue-chinh-hang_1794942387.webp',
                ],
            ],
            'victor-br9212' => [
                'name' => 'Túi vợt Victor BR9216EX (Dòng BR92)',
                'short_description' => 'Túi vợt cầu lông Victor dòng BR92 (BR9216EX AB Trắng Xanh Dương) nhiều ngăn chuyên dụng: ngăn vợt cách nhiệt, ngăn giày riêng.',
                'description' => 'Túi cầu lông Victor BR9216EX (thế hệ kế nhiệm dòng BR9212) làm từ Polyester + PU chống bám bụi nhẹ, trang bị ngăn đựng vợt lót cách nhiệt, ngăn giày tách biệt và quai đeo đệm êm.',
                'specs' => [
                    'sport' => 'badminton',
                    'category' => 'bag',
                    'material' => 'Polyester + PU chống thấm nhẹ',
                    'capacity' => '6 vợt + ngăn giày riêng + ngăn phụ kiện',
                    'color' => 'Trắng / Xanh Dương (BR9216EX AB)',
                ],
                'images' => [
                    'https://cdn.shopvnb.com/uploads/gallery/tui-cau-long-victor-br9216ex-ab-trang-xanh-duong-chinh-hang_1793752150.webp',
                ],
            ],
            'yonex-ac102ex' => [
                'short_description' => 'Quấn cán vợt cầu lông Yonex Super Grap AC102EX (cuộn lẻ) chính hãng, êm tay, độ bám cao và thấm hút mồ hôi tốt.',
                'description' => 'Yonex AC102EX (Super Grap) là dòng quấn cán cao su Polyurethane bán chạy hàng đầu thế giới, độ dày 0.6mm tạo cảm giác cầm vợt chắc chắn, chống trơn trượt hiệu quả.',
                'specs' => [
                    'sport' => 'badminton',
                    'category' => 'accessory',
                    'material' => 'Polyurethane cao cấp',
                    'size' => 'Rộng 25mm × Dài 1200mm × Dày 0.6mm',
                    'pack' => 'Cuộn lẻ (1 cái)',
                ],
                'images' => [
                    'https://cdn.shopvnb.com/uploads/san_pham/quan-can-yonex-xin-ac102ex-cai--1.webp',
                ],
            ],
        ];

        foreach ($catalogUpdates as $slug => $item) {
            $product = Product::where('slug', $slug)->first();
            if (! $product) {
                continue;
            }
            $updateFields = [
                'short_description' => $item['short_description'],
                'description' => $item['description'],
                'specs' => $item['specs'],
                'thumbnail' => $item['images'][0],
            ];
            if (! empty($item['name'])) {
                $updateFields['name'] = $item['name'];
            }
            $product->update($updateFields);
            $this->syncRealImages($product, $item['images']);
        }

        // Bổ sung 4 sản phẩm cầu lông thực tế phổ biến (idempotent) với 100% ảnh khớp đúng từng model.
        $additionalProducts = [
            [
                'name' => 'Yonex Arcsaber 11 Pro',
                'slug' => 'yonex-arcsaber-11-pro',
                'sku' => 'VOT-YX-ARC11P',
                'category_slug' => 'vot-cau-long',
                'brand_slug' => 'yonex',
                'base_price' => 4290000,
                'is_featured' => true,
                'short_description' => 'Vợt công thủ toàn diện Yonex Arcsaber 11 Pro — "ông vua điều cầu" với khả năng giữ cầu và kiểm soát cực chính xác.',
                'description' => 'Yonex Arcsaber 11 Pro nâng cấp công nghệ Enhanced Arcsaber Frame kết hợp Pocketing Booster giúp tăng thời gian tiếp xúc cầu trên mặt lưới, tối ưu các pha điều cầu, phông cầu và đánh đôi linh hoạt.',
                'specs' => [
                    'sport' => 'badminton',
                    'category' => 'racket',
                    'level' => 'intermediate',
                    'weight_class' => '4U (83g) / 3U (88g)',
                    'balance' => 'Cân bằng (~295mm, Even Balance)',
                    'flex' => 'Cứng (Stiff)',
                    'shaft' => 'HM Graphite + Super HMG + Ultra PE Fiber',
                    'max_tension' => '27 lbs (4U) / 28 lbs (3U)',
                    'playing_style' => 'Công thủ toàn diện, điều cầu chính xác',
                ],
                'variants' => [
                    ['sku' => 'VOT-YX-ARC11P-4U', 'name' => '4U G5', 'price' => 4290000, 'color' => 'Xám Đỏ (Grayish Pearl)', 'weight_grams' => 83, 'grip_size' => 'G5', 'qty' => 9],
                    ['sku' => 'VOT-YX-ARC11P-3U', 'name' => '3U G5', 'price' => 4390000, 'color' => 'Xám Đỏ (Grayish Pearl)', 'weight_grams' => 88, 'grip_size' => 'G5', 'qty' => 5],
                ],
                'images' => [
                    'https://cdn.shopvnb.com/uploads/san_pham/vot-cau-long-yonex-arcsaber-11-pro-chinh-hang-1.webp',
                    'https://cdn.shopvnb.com/uploads/san_pham/vot-cau-long-yonex-arcsaber-11-pro_1743108741.jpg',
                ],
            ],
            [
                'name' => 'Yonex Nanoflare 700 Pro',
                'slug' => 'yonex-nanoflare-700-pro',
                'sku' => 'VOT-YX-NF700P',
                'category_slug' => 'vot-cau-long',
                'brand_slug' => 'yonex',
                'base_price' => 4190000,
                'is_featured' => true,
                'short_description' => 'Vợt nhẹ đầu tốc độ Yonex Nanoflare 700 Pro, vung nhanh, trợ lực tốt và rất dễ làm quen cho người mới đến khá.',
                'description' => 'Yonex Nanoflare 700 Pro sở hữu hệ thống Sonic Flare System và khung khí động học mở rộng giúp tăng tốc độ đầu vợt, hỗ trợ phòng thủ, chụp lưới và phản tạt linh hoạt.',
                'specs' => [
                    'sport' => 'badminton',
                    'category' => 'racket',
                    'level' => 'beginner',
                    'weight_class' => '4U (83g) / 5U (78g)',
                    'balance' => 'Nhẹ đầu (Head Light)',
                    'flex' => 'Trung bình (Medium)',
                    'shaft' => 'HM Graphite + Super HMG + Servo Filter',
                    'max_tension' => '28 lbs (4U) / 27 lbs (5U)',
                    'playing_style' => 'Tốc độ, phản tạt, đánh đôi dễ làm quen',
                ],
                'variants' => [
                    ['sku' => 'VOT-YX-NF700P-4U', 'name' => '4U G5', 'price' => 4190000, 'color' => 'Tím Đêm (Midnight Purple)', 'weight_grams' => 83, 'grip_size' => 'G5', 'qty' => 11],
                    ['sku' => 'VOT-YX-NF700P-5U', 'name' => '5U G5', 'price' => 4090000, 'color' => 'Tím Đêm (Midnight Purple)', 'weight_grams' => 78, 'grip_size' => 'G5', 'qty' => 7],
                ],
                'images' => [
                    'https://cdn.shopvnb.com/uploads/gallery/vot-cau-long-yonex-nanoflare-700-pro-chinh-hang_1727042472.webp',
                    'https://cdn.shopvnb.com/uploads/gallery/vot-cau-long-yonex-nanoflare-700-pro-chinh-hang-1_1724277329.webp',
                ],
            ],
            [
                'name' => 'Li-Ning Halbertec 8000',
                'slug' => 'lining-halbertec-8000',
                'sku' => 'VOT-LN-HB8000',
                'category_slug' => 'vot-cau-long',
                'brand_slug' => 'lining',
                'base_price' => 3790000,
                'is_featured' => true,
                'short_description' => 'Vợt cân bằng kiểm soát Li-Ning Halbertec 8000 với phối màu xanh hồng đặc trưng và thân vợt carbon T1100.',
                'description' => 'Li-Ning Halbertec 8000 nổi bật với độ ổn định mặt vợt cao nhờ công nghệ ACC-Rif Tech và vật liệu T1100 + TB Nano, phù hợp cả đánh đơn điều cầu lẫn đánh đôi phản công nhanh.',
                'specs' => [
                    'sport' => 'badminton',
                    'category' => 'racket',
                    'level' => 'intermediate',
                    'weight_class' => '4U (83g) / 3U (88g)',
                    'balance' => 'Cân bằng (~295mm)',
                    'flex' => 'Trung bình cứng',
                    'shaft' => 'T1100 + Ultra-Modulus Graphite (6.8mm)',
                    'max_tension' => '30 lbs (4U) / 31 lbs (3U)',
                    'playing_style' => 'Công thủ toàn diện, kiểm soát cầu tốt',
                ],
                'variants' => [
                    ['sku' => 'VOT-LN-HB8000-4U', 'name' => '4U G5', 'price' => 3790000, 'color' => 'Xanh / Hồng', 'weight_grams' => 83, 'grip_size' => 'G5', 'qty' => 10],
                    ['sku' => 'VOT-LN-HB8000-3U', 'name' => '3U G5', 'price' => 3890000, 'color' => 'Xanh / Hồng', 'weight_grams' => 88, 'grip_size' => 'G5', 'qty' => 6],
                ],
                'images' => [
                    'https://cdn.shopvnb.com/uploads/gallery/vot-cau-long-lining-halbertec-8000-chinh-hang..webp',
                    'https://cdn.shopvnb.com/uploads/gallery/vot-cau-long-lining-halbertec-8000-chinh-hang-1.jpg',
                ],
            ],
            [
                'name' => 'Dây cước căng vợt Yonex BG65',
                'slug' => 'yonex-bg65',
                'sku' => 'PK-YX-BG65',
                'category_slug' => 'phu-kien',
                'brand_slug' => 'yonex',
                'base_price' => 145000,
                'is_featured' => false,
                'short_description' => 'Dây cước cầu lông Yonex BG-65 đường kính 0.70mm nổi tiếng siêu bền, ít chạy dây, phù hợp phong trào và tập luyện.',
                'description' => 'Yonex BG65 sử dụng lõi Multifilament Nylon đặc biệt kết hợp vỏ bện chống mài mòn giúp chịu lực căng tốt, bền bỉ vượt trội và cho cảm giác cầu đầm chắc.',
                'specs' => [
                    'sport' => 'badminton',
                    'category' => 'string',
                    'material' => 'Multifilament Nylon',
                    'size' => 'Đường kính 0.70mm × Dài 10m',
                    'playing_style' => 'Độ bền cao, đánh êm, giữ lực căng ổn định',
                ],
                'variants' => [
                    ['sku' => 'PK-YX-BG65-TRANG', 'name' => 'Trắng (0.70mm)', 'price' => 145000, 'color' => 'Trắng', 'weight_grams' => null, 'grip_size' => null, 'qty' => 50],
                    ['sku' => 'PK-YX-BG65-VANG', 'name' => 'Vàng (0.70mm)', 'price' => 145000, 'color' => 'Vàng', 'weight_grams' => null, 'grip_size' => null, 'qty' => 40],
                ],
                'images' => [
                    'https://cdn.shopvnb.com/uploads/san_pham/day-cuoc-cang-vot-yonex-bg-65_1739748843.jpg',
                ],
            ],
        ];

        foreach ($additionalProducts as $entry) {
            $category = Category::where('slug', $entry['category_slug'])->first();
            $brand = Brand::where('slug', $entry['brand_slug'])->first();
            if (! $category || ! $brand) {
                continue;
            }

            $product = Product::updateOrCreate(['slug' => $entry['slug']], [
                'category_id' => $category->id,
                'brand_id' => $brand->id,
                'name' => $entry['name'],
                'sku' => $entry['sku'],
                'short_description' => $entry['short_description'],
                'description' => $entry['description'],
                'base_price' => $entry['base_price'],
                'status' => 'active',
                'is_featured' => $entry['is_featured'],
                'thumbnail' => $entry['images'][0],
                'specs' => $entry['specs'],
                'published_at' => now(),
            ]);

            foreach ($entry['variants'] as $v) {
                $variant = ProductVariant::updateOrCreate(['sku' => $v['sku']], [
                    'product_id' => $product->id,
                    'name' => $v['name'],
                    'price' => $v['price'],
                    'color' => $v['color'],
                    'weight_grams' => $v['weight_grams'],
                    'grip_size' => $v['grip_size'],
                    'is_active' => true,
                ]);
                Inventory::firstOrCreate(
                    ['variant_id' => $variant->id],
                    ['quantity' => $v['qty'], 'min_stock' => 5]
                );
            }

            $this->syncRealImages($product, $entry['images']);
        }
    }

    private function enrichTaxonomies(): void
    {
        $categoryDescriptions = [
            'vot-cau-long' => 'Vợt cầu lông chính hãng Yonex, Victor, Li-Ning đủ dòng tấn công, phản tạt và toàn diện.',
            'giay-cau-long' => 'Giày cầu lông chuyên dụng giảm chấn, ôm chân và chống trượt cho sân thảm và sân gỗ.',
            'qua-cau-long' => 'Ống cầu lông lông ngỗng và cầu tập luyện chuẩn tốc độ 77, độ bay ổn định.',
            'ao-quan-the-thao' => 'Trang phục thi đấu cầu lông thoáng khí, thấm hút mồ hôi và co giãn linh hoạt.',
            'balo-tui-vot' => 'Balo và túi đựng vợt nhiều ngăn có ngăn giày riêng và lớp đệm bảo vệ khung vợt.',
            'phu-kien' => 'Dây cước căng vợt, quấn cán chống trượt, vớ thể thao và phụ kiện hỗ trợ ra sân.',
        ];
        foreach ($categoryDescriptions as $slug => $description) {
            Category::where('slug', $slug)->update(['description' => $description]);
        }

        $brandDescriptions = [
            'yonex' => 'Thương hiệu cầu lông số 1 Nhật Bản với các dòng Astrox, Arcsaber, Nanoflare và Power Cushion.',
            'victor' => 'Thương hiệu cầu lông hàng đầu Đài Loan nổi bật với Auraspeed, Thruster và dòng giày NitroLite.',
            'lining' => 'Thương hiệu thể thao cao cấp Trung Quốc với các dòng Axforce, Halbertec và Bladex.',
            'mizuno' => 'Thương hiệu thể thao Nhật Bản nổi tiếng với công nghệ đệm Mizuno Wave êm ái và bền bỉ.',
        ];
        foreach ($brandDescriptions as $slug => $description) {
            Brand::where('slug', $slug)->update(['description' => $description]);
        }
    }

    private function syncRealImages(Product $product, array $urls): void
    {
        $urls = array_values($urls);
        // Xóa sạch ảnh placeholder giả từ DemoDataSeeder.
        ProductImage::where('product_id', $product->id)
            ->where('path', 'like', 'products/placeholder-%')
            ->delete();

        // Dọn ảnh CDN seed cũ không còn trong danh sách chuẩn (giữ nguyên ảnh /storage/... do Admin upload).
        ProductImage::where('product_id', $product->id)
            ->where(fn ($query) => $query
                ->where('path', 'like', 'https://cdn.shopvnb.com/%')
                ->orWhere('path', 'like', 'https://dkjulgymkya8y.cloudfront.net/%'))
            ->whereNotIn('path', $urls)
            ->delete();

        // Hạ ảnh chính cũ (nếu có) trước khi đồng bộ ảnh seed để luôn duy nhất 1 is_primary = true.
        if ($urls !== []) {
            ProductImage::where('product_id', $product->id)
                ->where('path', '!=', $urls[0])
                ->where('is_primary', true)
                ->update(['is_primary' => false]);
        }

        foreach ($urls as $index => $url) {
            ProductImage::updateOrCreate(
                ['product_id' => $product->id, 'path' => $url],
                ['is_primary' => $index === 0, 'sort_order' => $index]
            );
        }
    }
}
