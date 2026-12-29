<?php

namespace App\Modules\Catalog\Services;

use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Models\ProductImage;
use App\Modules\Catalog\Models\ProductVariant;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class ProductImageService
{
    public function add(Product $product, array $data): ProductImage
    {
        $this->guardVariant($product, $data['variant_id'] ?? null);
        $isFirst = ! $product->images()->exists();

        return DB::transaction(function () use ($product, $data, $isFirst) {
            $makePrimary = (bool) ($data['is_primary'] ?? false) || $isFirst;
            if ($makePrimary) {
                $product->images()->update(['is_primary' => false]);
            }
            $sortOrder = $data['sort_order'] ?? (((int) $product->images()->max('sort_order')) + 1);

            return ProductImage::create([
                'product_id' => $product->id,
                'variant_id' => $data['variant_id'] ?? null,
                'path' => $data['path'],
                'is_primary' => $makePrimary,
                'sort_order' => $sortOrder,
            ]);
        });
    }

    public function update(Product $product, ProductImage $image, array $data): ProductImage
    {
        if ((int) $image->product_id !== (int) $product->id) {
            abort(404);
        }
        if (array_key_exists('variant_id', $data)) {
            $this->guardVariant($product, $data['variant_id']);
        }

        return DB::transaction(function () use ($product, $image, $data) {
            if (array_key_exists('is_primary', $data) && $data['is_primary']) {
                $product->images()->whereKeyNot($image->id)->update(['is_primary' => false]);
                $data['is_primary'] = true;
            } elseif (array_key_exists('is_primary', $data) && ! $data['is_primary'] && $image->is_primary) {
                $other = $product->images()->whereKeyNot($image->id)->orderBy('sort_order')->orderBy('id')->first();
                if ($other) {
                    $image->update(['is_primary' => false]);
                    $other->update(['is_primary' => true]);
                    unset($data['is_primary']);
                } else {
                    // Luôn giữ ít nhất một ảnh đại diện nếu sản phẩm còn ảnh.
                    $data['is_primary'] = true;
                }
            }
            $image->update($data);

            return $image->fresh();
        });
    }

    public function delete(Product $product, ProductImage $image): void
    {
        if ((int) $image->product_id !== (int) $product->id) {
            abort(404);
        }
        DB::transaction(function () use ($product, $image) {
            $wasPrimary = (bool) $image->is_primary;
            $image->delete();
            if ($wasPrimary) {
                $next = $product->images()->orderBy('sort_order')->orderBy('id')->first();
                $next?->update(['is_primary' => true]);
            }
        });
    }

    public function replaceForProduct(Product $product, array $images): void
    {
        DB::transaction(function () use ($product, $images) {
            $product->images()->delete();
            foreach (array_values($images) as $index => $image) {
                $variantId = $image['variant_id'] ?? null;
                $this->guardVariant($product, $variantId);
                ProductImage::create([
                    'product_id' => $product->id,
                    'variant_id' => $variantId,
                    'path' => $image['path'],
                    'is_primary' => (bool) ($image['is_primary'] ?? $index === 0),
                    'sort_order' => $image['sort_order'] ?? $index,
                ]);
            }
            $primary = $product->images()->where('is_primary', true)->orderBy('sort_order')->orderBy('id')->first();
            if (! $primary) {
                $product->images()->orderBy('sort_order')->orderBy('id')->first()?->update(['is_primary' => true]);
            } else {
                $product->images()->whereKeyNot($primary->id)->update(['is_primary' => false]);
            }
        });
    }

    private function guardVariant(Product $product, ?int $variantId): void
    {
        if ($variantId === null) {
            return;
        }
        $exists = ProductVariant::where('product_id', $product->id)->whereKey($variantId)->exists();
        if (! $exists) {
            throw ValidationException::withMessages([
                'variant_id' => ['Biến thể không thuộc sản phẩm này.'],
            ]);
        }
    }
}
