<?php

namespace App\Modules\BadmintonUtilities\Http\Controllers;

use App\Modules\Catalog\Models\Brand;
use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Models\ProductVariant;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class SettingsController
{
    private const TABLES = ['specs' => 'racket_specs', 'sizes' => 'shoe_sizes', 'strings' => 'string_options', 'pairs' => 'product_pairings'];

    public function index()
    {
        $data = [];
        foreach (self::TABLES as $kind => $table) {
            $data[$kind] = DB::table($table)->orderBy('id')->get();
        }
        $data['products'] = Product::with('category:id,slug')->get(['id', 'name', 'category_id']);
        $data['brands'] = Brand::where('is_active', true)->get(['id', 'name']);
        $data['variants'] = ProductVariant::with('product:id,name')->whereHas('product.category', fn ($q) => $q->where('slug', 'phu-kien'))->get(['id', 'sku', 'product_id']);

        return $data;
    }

    public function save(Request $request, string $kind, ?int $id = null)
    {
        $table = self::TABLES[$kind] ?? abort(404);
        $unique = fn ($column) => Rule::unique($table, $column)->ignore($id);
        $fields = match ($kind) {
            'specs' => ['product_id' => ['required', 'integer', $unique('product_id')], 'weight' => 'required|numeric|decimal:0,1|between:50,110',
                'balance' => 'required|integer|between:240,360', 'stiffness' => 'required|integer|between:1,5', 'max_kg' => 'required|numeric|decimal:0,1|between:5,20'],
            'sizes' => ['brand_id' => 'required|integer|exists:brands,id', 'cm' => ['required', 'numeric', 'decimal:0,1', 'between:10,40', $unique('cm')->where('brand_id', $request->integer('brand_id'))], 'eu' => 'required|numeric|decimal:0,1|between:15,60'],
            'strings' => ['variant_id' => ['required', 'integer', $unique('variant_id')], 'fee' => 'required|integer|between:0,10000000'],
            'pairs' => ['product_id' => 'required|integer|exists:products,id', 'accessory_id' => ['required', 'integer', 'different:product_id', $unique('accessory_id')->where('product_id', $request->integer('product_id'))]]
        };
        $data = $request->validate($fields, [
            'product_id.unique' => 'Vợt đã có thông số. Chọn Sửa tại dòng tương ứng.',
            'variant_id.unique' => 'Biến thể này đã có phí căng. Chọn Sửa để đổi phí.',
            'cm.unique' => 'Hãng này đã có size cho chiều dài đã chọn. Hãy sửa dòng hiện có.',
            'accessory_id.unique' => 'Cặp sản phẩm mua kèm này đã tồn tại.',
            'required' => 'Vui lòng điền đủ thông tin.', 'integer' => 'Giá trị phải là số nguyên.',
            'numeric' => 'Vui lòng nhập số.', 'decimal' => 'Chỉ nhập tối đa một chữ số thập phân.',
            'between' => 'Giá trị phải nằm trong khoảng :min đến :max.', 'different' => 'Không thể mua kèm chính sản phẩm này.',
            'exists' => 'Không tìm thấy dữ liệu được chọn.',
        ]);
        if ($kind === 'specs') {
            abort_unless(Product::whereKey($data['product_id'])->whereHas('category', fn ($q) => $q->where('slug', 'vot-cau-long'))->exists(), 422, 'Chỉ cấu hình cho vợt.');
        }
        if ($kind === 'strings') {
            abort_unless(ProductVariant::whereKey($data['variant_id'])->whereHas('product.category', fn ($q) => $q->where('slug', 'phu-kien'))->exists(), 422, 'Chọn biến thể cước trong phụ kiện.');
        }
        if ($kind === 'pairs') {
            abort_unless(Product::whereKey($data['accessory_id'])->whereHas('category', fn ($q) => $q->whereIn('slug', ['phu-kien', 'balo-tui-vot']))->exists(), 422, 'Chọn phụ kiện hoặc bao vợt.');
        }
        try {
            if ($id !== null) {
                abort_unless(DB::table($table)->where('id', $id)->update($data), 404);
            } else {
                $id = DB::table($table)->insertGetId($data);
            }

        } catch (UniqueConstraintViolationException $e) {
            abort(422, 'Cấu hình vừa được tạo. Tải lại trang và chọn Sửa.');
        }

        return ['data' => ['id' => $id] + $data];
    }

    public function remove(string $kind, int $id)
    {
        abort_unless(DB::table(self::TABLES[$kind] ?? abort(404))->delete($id), 404);

        return response()->noContent();
    }
}
