<?php

namespace App\Modules\Catalog\Services;

use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Models\ProductImage;
use App\Modules\Catalog\Models\ProductVariant;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

class ProductImageService
{
    public function add(Product $product, array $data, ?UploadedFile $file = null): ProductImage
    {
        $this->guardVariant($product, isset($data['variant_id']) ? (int) $data['variant_id'] : null);
        $isFirst = ! $product->images()->exists();

        $path = trim((string) ($data['path'] ?? ''));
        if ($file !== null) {
            $stored = Storage::disk('public')->putFile("products/{$product->id}", $file);
            $path = '/storage/'.$stored;
        }
        if ($path === '') {
            throw ValidationException::withMessages([
                'path' => ['Vui lòng nhập đường dẫn ảnh hoặc chọn tệp ảnh tải lên.'],
            ]);
        }

        return DB::transaction(function () use ($product, $data, $isFirst, $path) {
            $isVideo = $this->isVideoPath($path);
            $makePrimary = ! $isVideo && ((bool) ($data['is_primary'] ?? false) || $isFirst);
            if ($makePrimary) {
                $product->images()->update(['is_primary' => false]);
            }
            $sortOrder = $data['sort_order'] ?? (((int) $product->images()->max('sort_order')) + 1);

            $image = ProductImage::create([
                'product_id' => $product->id,
                'variant_id' => $data['variant_id'] ?? null,
                'path' => $path,
                'is_primary' => $makePrimary,
                'sort_order' => $sortOrder,
            ]);

            if ($makePrimary) {
                $product->update(['thumbnail' => $path]);
            }

            return $image;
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
            $fresh = $image->fresh();
            if ($fresh->is_primary && ! $this->isVideoPath((string) $fresh->path)) {
                $product->update(['thumbnail' => $fresh->path]);
            } elseif (isset($other) && $other && ! $this->isVideoPath((string) $other->path)) {
                $product->update(['thumbnail' => $other->path]);
            }

            return $fresh;
        });
    }

    public function delete(Product $product, ProductImage $image): void
    {
        if ((int) $image->product_id !== (int) $product->id) {
            abort(404);
        }
        DB::transaction(function () use ($product, $image) {
            $wasPrimary = (bool) $image->is_primary;
            $deletedPath = (string) $image->path;
            $image->delete();
            if ($wasPrimary) {
                $remaining = $product->images()->orderBy('sort_order')->orderBy('id')->get();
                $nextImage = $remaining->first(fn (ProductImage $img) => ! $this->isVideoPath((string) $img->path));
                if ($nextImage) {
                    $nextImage->update(['is_primary' => true]);
                    $product->update(['thumbnail' => $nextImage->path]);
                } else {
                    $product->update(['thumbnail' => null]);
                }
            }
            if (str_starts_with($deletedPath, '/storage/products/')) {
                Storage::disk('public')->delete(substr($deletedPath, strlen('/storage/')));
            }
        });
    }

    public function replaceForProduct(Product $product, array $images): void
    {
        $oldStoragePaths = $product->images()
            ->pluck('path')
            ->filter(fn ($p) => is_string($p) && str_starts_with($p, '/storage/products/'))
            ->values()
            ->all();

        $newPaths = collect($images)
            ->pluck('path')
            ->filter(fn ($p) => is_string($p))
            ->values()
            ->all();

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
            $allRows = $product->images()->orderBy('sort_order')->orderBy('id')->get();
            $primary = $allRows->first(fn (ProductImage $img) => $img->is_primary && ! $this->isVideoPath((string) $img->path))
                ?? $allRows->first(fn (ProductImage $img) => ! $this->isVideoPath((string) $img->path));
            if ($primary) {
                $product->images()->whereKeyNot($primary->id)->update(['is_primary' => false]);
                if (! $primary->is_primary) {
                    $primary->update(['is_primary' => true]);
                }
                $product->update(['thumbnail' => $primary->path]);
            } else {
                $product->images()->update(['is_primary' => false]);
                $product->update(['thumbnail' => null]);
            }
        });

        foreach ($oldStoragePaths as $oldPath) {
            if (! in_array($oldPath, $newPaths, true)) {
                Storage::disk('public')->delete(substr($oldPath, strlen('/storage/')));
            }
        }
    }

    private function isVideoPath(string $path): bool
    {
        $clean = strtolower((string) parse_url($path, PHP_URL_PATH));

        return (bool) preg_match('/\.(mp4|webm|mov)$/', $clean);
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
