<?php

namespace App\Modules\BadmintonUtilities\Http\Controllers;

use App\Modules\BadmintonUtilities\Models\StringReminder;
use App\Modules\BadmintonUtilities\Services\Advisor;
use App\Modules\BadmintonUtilities\Services\Stringing;
use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Orders\Models\Order;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class UtilitiesController
{
    public function options(Advisor $advisor)
    {
        return ['comparison'=>['rackets'=>$advisor->catalog('rackets'),'shoes'=>$advisor->catalog('shoes')], 'rackets' => $advisor->rackets(), 'brands' => DB::table('brands')->where('is_active', true)
            ->whereIn('id', DB::table('shoe_sizes')->select('brand_id'))->get(['id', 'name'])];
    }

    public function quiz(Request $request, Advisor $advisor)
    {
        return ['data' => $advisor->recommend($request->validate([
            'level' => 'required|in:beginner,regular,advanced', 'style' => 'required|in:attack,defense,mixed',
            'strength' => 'required|in:light,medium,strong', 'budget' => 'required|integer|min:1',
        ]))];
    }

    public function compare(Request $request, Advisor $advisor)
    {
        $ids = $request->validate(['ids' => 'required|array|min:2|max:3', 'ids.*' => 'required|integer|distinct'])['ids'];
        $type=$request->validate(['type'=>'sometimes|in:rackets,shoes'])['type']??'rackets';
        $rows = $advisor->catalog($type)->whereIn('id', $ids)->values();
        abort_unless($rows->count() === count($ids), 422, 'Sản phẩm không khả dụng hoặc sai danh mục.');

        return ['data' => $rows];
    }

    public function size(Request $request)
    {
        $data = $request->validate(['brand_id' => 'required|integer|exists:brands,id', 'cm' => 'required|numeric|decimal:0,1|between:10,40']);
        $sizes = DB::table('shoe_sizes')->where('brand_id', $data['brand_id']);
        $row = $sizes->whereBetween('cm', [$data['cm'], $data['cm'] + 0.5])->orderBy('cm')->first();
        abort_unless($row, 422, 'Không có size phù hợp trong bảng của hãng.');

        $budget=$request->validate(['budget'=>'nullable|integer|min:1'])['budget']??null;
        $matches=Product::where('status','active')->where('brand_id',$data['brand_id'])
            ->whereHas('category',fn($q)=>$q->where('slug','giay-cau-long'))
            ->withWhereHas('variants',fn($q)=>$q->where('is_active',true)
                ->whereIn('size',array_unique([(string)$row->eu,(string)(float)$row->eu]))
                ->when($budget,fn($q)=>$q->where('price','<=',$budget))
                ->whereHas('inventory',fn($q)=>$q->whereColumn('quantity','>','reserved_quantity'))->orderBy('price'))
            ->get(['id','name','slug']);
        return ['data' => $row,'matches'=>$matches];
    }

    public function product(Product $product, Advisor $advisor)
    {
        abort_unless($product->status === 'active', 404);
        $ids = DB::table('product_pairings')->where('product_id', $product->id)->pluck('accessory_id');
        $spec = DB::table('racket_specs')->where('product_id', $product->id)->first();

        return ['spec' => $spec, 'related' => $advisor->available()->whereIn('id', $ids)->get(['id', 'name', 'slug']),
            'strings' => $spec ? Stringing::options()->orderBy('s.id')->get()->map(fn ($s) => collect($s)->only(['variant_id', 'fee', 'name', 'sku', 'price'])) : []];
    }

    public function quote(Request $request)
    {
        $data = $request->validate(['variant_id' => 'required|integer', 'quantity' => 'required|integer|min:1', 'stringing' => 'required|array']);

        return ['data' => Stringing::quote(ProductVariant::findOrFail($data['variant_id']), $data['stringing'], $data['quantity'])];
    }

    public function reminder(Request $request, int $order)
    {
        $input = $request->validate(['enabled' => 'required|boolean', 'sessions' => 'required|integer|between:0,100']);

        return DB::transaction(function () use ($order, $request, $input) {
            $o = Order::where('user_id', $request->user()->id)->lockForUpdate()->findOrFail($order);
            abort_if(in_array($o->status, ['cancelled', 'returned']) || ! Stringing::eligible($o), 422, 'Đơn không áp dụng nhắc cước.');
            $row = StringReminder::lockForUpdate()->firstOrNew(['order_id' => $order]);
            abort_if($row->sent_at, 422, 'Đã gửi nhắc cho đơn này.');
            $row->fill($input);
            if ($o->status === 'completed') {
                $row->completed_at ??= $o->shipment?->delivered_at ?? $o->updated_at;
            }
            $row->reschedule();

            return ['data' => $row];
        });
    }
}
