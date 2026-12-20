<?php

namespace App\Modules\Catalog\Database\Seeders;

use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Models\ProductImage;
use Illuminate\Database\Seeder;

class ModuleSeeder extends Seeder
{
    public function run(): void
    {
        $rackets = [
            'yonex-astrox-100zz' => [
                'weight_class' => '4U (80-84g) / 3U (85-89g)',
                'balance' => 'Đầu nặng (Head Heavy)',
                'flex' => 'Cứng (Stiff)',
                'shaft' => 'Carbon Namd + Ultra PE',
                'max_tension' => '28 lbs',
                'playing_style' => 'Tấn công, smash mạnh',
            ],
            'victor-auraspeed-90k' => [
                'weight_class' => '4U (80-84g) / 3U (85-89g)',
                'balance' => 'Cân bằng (Even Balance)',
                'flex' => 'Trung bình cứng',
                'shaft' => 'Carbon Pyrofil',
                'max_tension' => '30 lbs',
                'playing_style' => 'Phản tạt, kiểm soát tốc độ',
            ],
            'lining-axforce-80' => [
                'weight_class' => '4U (80-84g) / 5U (75-79g)',
                'balance' => 'Cân bằng công thủ',
                'flex' => 'Trung bình',
                'shaft' => 'Carbon TB Nano + Wing Stabilizer',
                'max_tension' => '28 lbs',
                'playing_style' => 'Toàn diện, dễ làm quen',
            ],
        ];

        foreach ($rackets as $slug => $specs) {
            $product = Product::where('slug', $slug)->first();
            if (! $product) {
                continue;
            }
            $product->update([
                'specs' => array_merge($product->specs ?? [], ['sport' => 'badminton', 'category' => 'racket'], $specs),
                'thumbnail' => $product->thumbnail ?: 'products/placeholder-'.$product->id.'.jpg',
            ]);
            $this->addGalleryImage($product, 'products/placeholder-'.$product->id.'-2.jpg', 1);
        }

        $shoes = [
            'yonex-shb-65z3' => [
                'upper' => 'Da tổng hợp + lưới thoáng khí',
                'midsole' => 'Power Cushion+',
                'outsole' => 'Cao su đúc bám sân',
                'size_range' => 'EU 40 - 42',
                'court' => 'Sân trong nhà',
                'color' => 'Trắng / Xanh',
            ],
            'victor-a970nl' => [
                'upper' => 'Vải lưới kỹ thuật nhẹ',
                'midsole' => 'NitroLite Foam',
                'outsole' => 'Cao su VSR đa hướng',
                'size_range' => 'EU 40 - 42',
                'court' => 'Sân trong nhà',
                'color' => 'Đen / Xanh',
            ],
            'mizuno-wave-fang-2' => [
                'upper' => 'Da nhân tạo + lưới thoáng khí',
                'midsole' => 'Mizuno Wave',
                'outsole' => 'Cao su bám sân',
                'size_range' => 'EU 41 - 42',
                'court' => 'Sân trong nhà',
                'color' => 'Trắng / Xanh',
            ],
        ];

        foreach ($shoes as $slug => $specs) {
            $product = Product::where('slug', $slug)->first();
            if (! $product) {
                continue;
            }
            $product->update([
                'specs' => array_merge($product->specs ?? [], ['sport' => 'badminton', 'category' => 'shoes'], $specs),
                'thumbnail' => $product->thumbnail ?: 'products/placeholder-'.$product->id.'.jpg',
            ]);
            $this->addGalleryImage($product, 'products/placeholder-'.$product->id.'-2.jpg', 1);
        }

        // Bổ sung ảnh gallery cho các sản phẩm còn lại (cầu, áo, balo, phụ kiện).
        Product::whereNotIn('slug', array_merge(array_keys($rackets), array_keys($shoes)))
            ->where('status', 'active')
            ->get()
            ->each(function (Product $product) {
                $product->update([
                    'thumbnail' => $product->thumbnail ?: 'products/placeholder-'.$product->id.'.jpg',
                    'specs' => array_merge($product->specs ?? [], ['sport' => 'badminton']),
                ]);
                $this->addGalleryImage($product, 'products/placeholder-'.$product->id.'-2.jpg', 1);
            });
    }

    private function addGalleryImage(Product $product, string $path, int $sortOrder): void
    {
        ProductImage::firstOrCreate(
            ['product_id' => $product->id, 'path' => $path],
            ['is_primary' => false, 'sort_order' => $sortOrder]
        );
    }
}
