<?php

namespace App\Modules\Chatbot\Http\Controllers;

use App\Modules\BadmintonUtilities\Services\Advisor;
use App\Http\Controllers\Controller;
use App\Modules\Catalog\Models\Brand;
use App\Modules\Catalog\Models\Category;
use App\Modules\Catalog\Models\Product;
use Illuminate\Http\Request;

class ChatbotController extends Controller
{
    public function message(Request $request, Advisor $advisor)
    {
        $data = $request->validate(['message' => 'required|string|max:1000']);
        $msg = mb_strtolower($data['message']);
        if (preg_match('/chọn vợt|tư vấn vợt|gợi ý vợt|người mới|vợt.*(tấn công|phòng thủ|lực tay|công thủ|dưới|tầm|triệu)/u', $msg)) {
            $reply = $advisor->chat($msg);
            return response()->json(['data' => ['reply' => $reply, 'mode' => 'rule-based']]);
        }
        $reply = null;

        // simple data-driven intents
        if (preg_match('/(giá|duoi|dưới|tren|trên|tầm)\s*(\d+[\.,]?\d*)\s*(k|nghìn|nghin|tr|triệu|m)?/u', $msg, $m)) {
            $num = (float) str_replace(',', '.', $m[2]);
            $unit = $m[3] ?? '';
            $price = str_contains($unit, 'tr') || str_contains($unit, 'm') ? $num * 1000000 : (str_contains($unit, 'k') || str_contains($unit, 'ngh') ? $num * 1000 : $num);
            $op = str_contains($msg, 'dưới') || str_contains($msg, 'duoi') ? '<=' : (str_contains($msg, 'trên') || str_contains($msg, 'tren') ? '>=' : '<=');
            $products = Product::with('brand')->where('status', 'active')->where('base_price', $op, $price)->orderBy('base_price')->limit(5)->get(['id', 'name', 'slug', 'base_price', 'brand_id']);
            if ($products->count()) {
                $reply = "Mình tìm thấy các sản phẩm phù hợp tầm giá:\n".$products->map(fn ($p) => "- {$p->name} (".number_format($p->base_price, 0, ',', '.').'đ)')->implode("\n");
            } else {
                $reply = 'Mình chưa tìm thấy sản phẩm phù hợp mức giá đó. Bạn thử tầm giá khác nhé.';
            }
        }

        if (! $reply) {
            $brand = Brand::where('is_active', true)->get()->first(fn ($b) => str_contains($msg, mb_strtolower($b->name)));
            if ($brand) {
                $products = Product::where('status', 'active')->where('brand_id', $brand->id)->orderByDesc('is_featured')->limit(5)->get();
                $reply = $products->count()
                    ? "Các sản phẩm {$brand->name} nổi bật:\n".$products->map(fn ($p) => "- {$p->name} (".number_format($p->base_price, 0, ',', '.').'đ)')->implode("\n")
                    : "Hiện chưa có sản phẩm {$brand->name} đang bán.";
            }
        }

        if (! $reply) {
            $cat = Category::where('is_active', true)->get()->first(fn ($c) => str_contains($msg, mb_strtolower($c->name)) || str_contains($msg, mb_strtolower($c->slug)));
            $keywords = ['vợt' => 'vot', 'giày' => 'giay', 'cầu' => 'qua', 'áo' => 'ao', 'balo' => 'balo', 'túi' => 'balo', 'phụ kiện' => 'phu kien', 'grip' => 'phu kien'];
            if (! $cat) {
                foreach ($keywords as $k => $slug) {
                    if (str_contains($msg, $k)) {
                        $cat = Category::where('slug', 'like', "%$slug%")->first();
                        break;
                    }
                }
            }
            if ($cat) {
                $products = Product::where('status', 'active')->where('category_id', $cat->id)->limit(5)->get();
                $reply = "Một số {$cat->name} đang có:\n".$products->map(fn ($p) => "- {$p->name} (".number_format($p->base_price, 0, ',', '.').'đ)')->implode("\n");
                $reply .= "\nBạn cần tư vấn theo trình độ hay tầm giá không?";
            }
        }

        if (! $reply && str_contains($msg, 'đơn') || str_contains($msg, 'theo dõi')) {
            $reply = "Bạn có thể theo dõi đơn tại mục 'Đơn hàng của tôi' (cần đăng nhập). Nếu mua không cần tài khoản, vui lòng liên hệ hotline shop và cung cấp mã đơn.";
        }
        if (! $reply && (str_contains($msg, 'đổi trả') || str_contains($msg, 'bảo hành'))) {
            $reply = 'Chính sách hỗ trợ: shop tiếp nhận đổi trả/bảo hành theo tình trạng sản phẩm và hóa đơn. Bạn có thể tạo yêu cầu tại mục hỗ trợ hoặc liên hệ nhân viên để được kiểm tra.';
        }

        if (! $reply) {
            $reply = 'Mình là Badminton Assistant. Mình có thể tư vấn vợt/giày/phụ kiện, gợi ý theo tầm giá hoặc thương hiệu (Yonex, Victor, Li-Ning, Mizuno), và hướng dẫn đặt hàng/theo dõi đơn. (Chatbot đang chạy ở chế độ dữ liệu nội bộ; có thể tích hợp AI API sau qua cấu hình.)';
        }

        return response()->json(['data' => ['reply' => $reply, 'mode' => 'rule-based']]);
    }
}
