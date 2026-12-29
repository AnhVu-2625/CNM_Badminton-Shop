<?php

namespace App\Modules\Chatbot\Services;

use App\Modules\Authentication\Models\User;
use App\Modules\BadmintonUtilities\Services\Advisor;
use App\Modules\Catalog\Models\Brand;
use App\Modules\Catalog\Models\Category;
use App\Modules\Catalog\Models\Product;
use App\Modules\Orders\Models\Order;
use Illuminate\Support\Facades\Http;
use Throwable;

class ChatbotService
{
    /**
     * Trả lời tin nhắn chatbot dựa trên dữ liệu thật của cửa hàng.
     * Không bao giờ gửi khóa API ra response và không bịa giá/tồn/đơn.
     */
    public function respond(string $message, ?User $user): array
    {
        $message = trim($message);
        $lower = mb_strtolower($message);
        $context = $this->buildContext($message, $lower, $user);

        // Dữ liệu đơn hàng luôn trả lời tất định từ DB, không đi qua AI để tránh provider bịa/lộ đơn.
        if ($context['order_lookup_requested']) {
            return [
                'reply' => $this->ruleBasedReply($message, $lower, $user, $context),
                'mode' => 'rule-based',
                'products' => $context['products'],
                'orders' => $context['orders'],
            ];
        }

        // Hỏi giá/tồn kho cụ thể: luôn trả dữ liệu DB tất định, không để AI tự nêu số/trạng thái.
        if ($context['price_or_stock_question']) {
            return [
                'reply' => $this->ruleBasedReply($message, $lower, $user, $context),
                'mode' => 'rule-based',
                'products' => $context['products'],
                'orders' => $context['orders'],
            ];
        }

        if ($this->aiConfig()['api_key'] === '' && str_contains($lower, 'vợt') && preg_match('/nâng cao|tấn công|phòng thủ|tay mạnh|tay yếu/u', $lower)) {
            return ['reply' => app(Advisor::class)->chat($lower),
                'mode' => 'rule-based', 'products' => $context['products'], 'orders' => []];
        }

        $aiConfigured = $this->aiConfig()['api_key'] !== '';
        $reply = $aiConfigured ? $this->askAi($message, $context) : null;

        // Chỉ chấp nhận câu trả lời AI không chứa giá/mã đơn/link bịa đặt; nếu có thì fallback rule-based.
        if ($reply !== null && $this->aiReplyIsGrounded($reply, $context)) {
            $finalReply = $reply;
            if ($context['products'] !== []) {
                $finalReply .= "\n\nThông tin sản phẩm từ dữ liệu cửa hàng:\n".$this->formatProductLines($context['products']);
            }

            return [
                'reply' => $finalReply,
                'mode' => 'ai',
                'products' => $context['products'],
                'orders' => $context['orders'],
            ];
        }

        return [
            'reply' => $this->ruleBasedReply($message, $lower, $user, $context),
            'mode' => $aiConfigured ? 'fallback' : 'rule-based',
            'products' => $context['products'],
            'orders' => $context['orders'],
        ];
    }

    private function buildContext(string $message, string $lower, ?User $user): array
    {
        $shop = config('shop.info', [
            'name' => 'Badminton Shop',
            'address' => '123 Nguyễn Văn Linh, TP.HCM',
            'phone' => '0900 000 000',
            'email' => 'support@badminton.local',
            'hours' => '08:00 - 21:00 (Thứ 2 - Chủ nhật)',
            'shipping_note' => 'Giao hàng toàn quốc, miễn phí cho đơn từ 1.000.000đ.',
        ]);

        $products = $this->findProducts($message, $lower);
        $orders = $this->findOrders($message, $user);

        $policy = [
            'shipping' => $shop['shipping_note'] ?? 'Giao hàng toàn quốc.',
            'return' => 'Shop tiếp nhận đổi trả/bảo hành theo tình trạng sản phẩm và hóa đơn; vui lòng liên hệ hotline để được kiểm tra.',
            'ordering' => 'Chọn sản phẩm, thêm vào giỏ hàng, nhập thông tin nhận hàng và chọn phương thức thanh toán (COD hoặc chuyển khoản/Stripe); sau khi đặt sẽ nhận mã đơn để theo dõi.',
            'scope' => 'Chỉ tư vấn sản phẩm, giá, tồn kho, chính sách shop và đơn hàng của chính người dùng đang đăng nhập.',
            'contact' => trim(($shop['phone'] ?? '').' · '.($shop['address'] ?? ''), ' ·'),
        ];

        return [
            'shop' => $shop,
            'policy' => $policy,
            'products' => $products,
            'orders' => $orders,
            'order_lookup_requested' => $this->wantsOrderLookup($lower) || $orders !== [],
            'price_or_stock_question' => $this->wantsPriceOrStockCheck($lower),
            'authenticated' => $user !== null,
        ];
    }

    private function findProducts(string $message, string $lower): array
    {
        if (! $this->wantsProductAdvice($lower)) {
            return [];
        }

        $query = Product::query()
            ->with(['brand:id,name,slug', 'category:id,name,slug', 'variants.inventory'])
            ->where('status', 'active');

        $brand = Brand::where('is_active', true)->get()
            ->first(fn (Brand $b) => str_contains($lower, mb_strtolower($b->name)));
        if ($brand) {
            $query->where('brand_id', $brand->id);
        }

        $category = Category::where('is_active', true)->get()
            ->first(fn (Category $c) => str_contains($lower, mb_strtolower($c->name)) || str_contains($lower, mb_strtolower($c->slug)));
        if (! $category) {
            $keywords = ['vợt' => 'vot', 'giày' => 'giay', 'giầy' => 'giay', 'cầu' => 'qua', 'áo' => 'ao', 'quần' => 'ao', 'balo' => 'balo', 'túi' => 'balo', 'phụ kiện' => 'phu-kien', 'grip' => 'phu-kien', 'quấn cán' => 'phu-kien'];
            foreach ($keywords as $keyword => $slug) {
                if (str_contains($lower, $keyword)) {
                    $category = Category::where('is_active', true)->where('slug', 'like', "%{$slug}%")->first();
                    break;
                }
            }
        }
        if ($category) {
            $query->where('category_id', $category->id);
        }

        $priceRange = $this->parsePriceRange($lower);
        if ($priceRange['max'] !== null) {
            $query->where('base_price', '<=', $priceRange['max']);
        }
        if ($priceRange['min'] !== null) {
            $query->where('base_price', '>=', $priceRange['min']);
        }

        $products = $query->orderByDesc('is_featured')
            ->orderBy('base_price')
            ->orderBy('id')
            ->limit(50)
            ->get();

        // Chỉ gợi ý sản phẩm còn hàng (tổng tồn các biến thể > 0), đúng quy tắc gợi ý chung M14.
        $inStock = $products->map(function (Product $product) {
            $stock = (int) $product->variants->sum(fn ($variant) => (int) ($variant->inventory?->quantity ?? 0));

            return [
                'id' => $product->id,
                'name' => $product->name,
                'slug' => $product->slug,
                'brand' => $product->brand?->name,
                'category' => $product->category?->name,
                'price' => (float) $product->base_price,
                'stock' => $stock,
                'url' => '/products/'.$product->slug,
                'specs' => $product->specs ?? [],
                'description' => trim(($product->short_description ?? '').' '.($product->description ?? '')),
            ];
        })->filter(fn (array $product) => $product['stock'] > 0)->values();

        $level = $this->detectLevel($lower);
        if ($level !== null) {
            $matched = $inStock->filter(fn (array $product) => $this->matchesLevel($product, $level))->values();
            if ($matched->isNotEmpty()) {
                $inStock = $matched;
            }
        }

        return $inStock->take(5)->map(function (array $product) {
            unset($product['description']);

            return $product;
        })->all();
    }

    private function detectLevel(string $lower): ?string
    {
        foreach (['mới chơi', 'nguoi moi', 'người mới', 'nhập môn', 'nhap mon', 'beginner', 'cơ bản', 'co ban', 'dễ làm quen', 'de lam quen', 'mới bắt đầu', 'moi bat dau'] as $keyword) {
            if (str_contains($lower, $keyword)) {
                return 'beginner';
            }
        }
        foreach (['nâng cao', 'nang cao', 'chuyên nghiệp', 'chuyen nghiep', 'trình độ cao', 'trinh do cao', 'advanced', 'thi đấu', 'thi dau', 'tấn công', 'tan cong'] as $keyword) {
            if (str_contains($lower, $keyword)) {
                return 'advanced';
            }
        }

        return null;
    }

    private function matchesLevel(array $product, string $level): bool
    {
        $specLevel = mb_strtolower((string) ($product['specs']['level'] ?? ''));
        if ($specLevel !== '') {
            if ($specLevel === $level || $specLevel === 'intermediate') {
                return true;
            }
            if ($level === 'beginner' && in_array($specLevel, ['beginner', 'intermediate'], true)) {
                return true;
            }
        }

        $text = mb_strtolower(implode(' ', [
            $product['name'],
            $product['description'] ?? '',
            json_encode($product['specs'] ?? [], JSON_UNESCAPED_UNICODE),
        ]));

        return $level === 'beginner'
            ? str_contains($text, 'dễ làm quen') || str_contains($text, 'toàn diện') || str_contains($text, 'cơ bản') || str_contains($text, 'người mới') || str_contains($text, 'beginner')
            : str_contains($text, 'trình độ cao') || str_contains($text, 'nâng cao') || str_contains($text, 'tấn công') || str_contains($text, 'thi đấu') || str_contains($text, 'advanced');
    }

    private function findOrders(string $message, ?User $user): array
    {
        $lower = mb_strtolower($message);
        $orderCode = null;
        if (preg_match('/\b(ORD-[A-Z0-9-]+)\b/i', $message, $match)) {
            $orderCode = strtoupper($match[1]);
        }
        if (! $this->wantsOrderLookup($lower) && $orderCode === null) {
            return [];
        }
        if (! $user) {
            return [];
        }

        $query = Order::query()->where('user_id', $user->id)->withCount('items');
        if ($orderCode !== null) {
            $query->whereRaw('UPPER(code) = ?', [$orderCode]);
        }
        $orders = $query->orderByDesc('id')->limit(5)->get();

        return $orders->map(fn (Order $order) => [
            'code' => $order->code,
            'status' => $order->status,
            'payment_status' => $order->payment_status,
            'total' => (float) $order->total,
            'items_count' => (int) $order->items_count,
            'placed_at' => $order->placed_at?->toDateTimeString(),
        ])->all();
    }

    private function wantsOrderLookup(string $lower): bool
    {
        foreach (['đơn hàng', 'don hang', 'theo dõi đơn', 'theo doi don', 'trạng thái đơn', 'trang thai don', 'kiểm tra đơn', 'kiem tra don', 'đơn của tôi', 'don cua toi', 'order'] as $keyword) {
            if (str_contains($lower, $keyword)) {
                return true;
            }
        }

        return false;
    }

    private function wantsPriceOrStockCheck(string $lower): bool
    {
        foreach ([
            'giá', 'gia ', 'bao nhiêu tiền', 'bao nhieu tien', 'giá bao nhiêu', 'gia bao nhieu',
            'tồn kho', 'ton kho', 'còn hàng', 'con hang', 'hết hàng', 'het hang',
            'còn bao nhiêu', 'con bao nhieu', 'còn không', 'con khong', 'mua được không', 'mua duoc khong',
            'khuyến mãi', 'khuyen mai', 'thành tiền', 'thanh tien', 'tồn bao nhiêu', 'ton bao nhieu',
        ] as $keyword) {
            if (str_contains($lower, $keyword)) {
                return true;
            }
        }

        return false;
    }

    private function wantsProductAdvice(string $lower): bool
    {
        foreach (['vợt', 'giày', 'giầy', 'cầu', 'áo', 'quần', 'balo', 'túi', 'phụ kiện', 'grip', 'quấn cán', 'sản phẩm', 'san pham', 'giá', 'gia', 'tồn kho', 'ton kho', 'còn hàng', 'con hang', 'tư vấn', 'tu van', 'gợi ý', 'goi y', 'mua', 'chọn', 'chon', 'yonex', 'victor', 'li-ning', 'lining', 'mizuno', 'dưới', 'duoi', 'trên', 'tren', 'tầm', 'tam', 'triệu', 'trieu', 'nghìn', 'nghin'] as $keyword) {
            if (str_contains($lower, $keyword)) {
                return true;
            }
        }

        return false;
    }

    private function parsePriceRange(string $lower): array
    {
        $min = null;
        $max = null;

        if (preg_match('/(\d+(?:[.,]\d+)?)\s*(?:-|–|đến|den|tới|toi)\s*(\d+(?:[.,]\d+)?)\s*(k|nghìn|nghin|tr|triệu|trieu|m)?/iu', $lower, $m)) {
            $unit = $m[3] ?? '';
            $min = $this->toVnd($m[1], $unit);
            $max = $this->toVnd($m[2], $unit);
        } elseif (preg_match('/(?:dưới|duoi|trên|tren|tầm|tam|khoảng|khoang|ngân sách|ngan sach|giá|gia)\s*(?:từ|tu)?\s*(\d+(?:[.,]\d+)?)\s*(k|nghìn|nghin|tr|triệu|trieu|m)?/iu', $lower, $m)) {
            $value = $this->toVnd($m[1], $m[2] ?? '');
            if (str_contains($lower, 'dưới') || str_contains($lower, 'duoi') || str_contains($lower, 'khoảng') || str_contains($lower, 'khoang') || str_contains($lower, 'ngân sách') || str_contains($lower, 'ngan sach') || str_contains($lower, 'tầm') || str_contains($lower, 'tam')) {
                $max = $value;
            } elseif (str_contains($lower, 'trên') || str_contains($lower, 'tren')) {
                $min = $value;
            } else {
                $max = $value;
            }
        }

        return ['min' => $min, 'max' => $max];
    }

    private function toVnd(string $number, string $unit): float
    {
        $value = (float) str_replace(',', '.', $number);
        $unit = mb_strtolower(trim($unit));
        if (str_contains($unit, 'tr') || str_contains($unit, 'triệu') || str_contains($unit, 'trieu') || $unit === 'm') {
            return $value * 1000000;
        }
        if (str_contains($unit, 'k') || str_contains($unit, 'nghìn') || str_contains($unit, 'nghin')) {
            return $value * 1000;
        }

        return $value;
    }

    private function formatProductLines(array $products): string
    {
        return collect($products)->map(function (array $product) {
            $price = number_format($product['price'], 0, ',', '.').'đ';
            $stock = $product['stock'] > 0 ? "còn {$product['stock']} sản phẩm" : 'tạm hết hàng';
            $brand = $product['brand'] ? " ({$product['brand']})" : '';

            return "- {$product['name']}{$brand}: {$price}, {$stock} — {$product['url']}";
        })->implode("\n");
    }

    private function aiReplyIsGrounded(string $reply, array $context): bool
    {
        $allowedCodes = collect($context['orders'])->pluck('code')->map(fn ($code) => mb_strtoupper((string) $code))->all();
        if (preg_match_all('/\bORD-[A-Z0-9-]+\b/i', $reply, $matches)) {
            foreach ($matches[0] as $code) {
                if (! in_array(mb_strtoupper($code), $allowedCodes, true)) {
                    return false;
                }
            }
        }

        $allowedUrls = collect($context['products'])->pluck('url')->all();
        if (preg_match_all('/\/products\/[A-Za-z0-9\-_]+/i', $reply, $matches)) {
            foreach ($matches[0] as $url) {
                if (! in_array($url, $allowedUrls, true)) {
                    return false;
                }
            }
        }

        // Mọi con số giá/tồn/tiền tệ trong câu AI phải khớp dữ liệu thật trong context.
        $allowedNumbers = [];
        foreach ($context['products'] as $product) {
            $allowedNumbers[] = (float) $product['price'];
            $allowedNumbers[] = (float) $product['stock'];
        }
        foreach ($context['orders'] as $order) {
            $allowedNumbers[] = (float) $order['total'];
            $allowedNumbers[] = (float) $order['items_count'];
        }
        if (preg_match_all('/\d[\d.,]*\s*(?:đ|vnd|triệu|nghìn|k)\b/iu', $reply, $matches)) {
            foreach ($matches[0] as $match) {
                if (! in_array($this->parseMentionedNumber($match), $allowedNumbers, true)) {
                    return false;
                }
            }
        }
        if (preg_match_all('/\b\d{1,3}(?:[.,]\d{3})+\b/', $reply, $matches)) {
            foreach ($matches[0] as $match) {
                $value = (float) str_replace(['.', ','], '', $match);
                if (! in_array($value, $allowedNumbers, true)) {
                    return false;
                }
            }
        }

        // Khẳng định giá/tồn/trạng thái bằng chữ hoặc số lượng không rõ đơn vị đều bị loại để fallback DB.
        if (preg_match('/\b(?:giá(?:\s*bán|\s*niêm\s*yết)?|tồn(?:\s*kho)?|còn\s+hàng|hết\s+hàng|tạm\s+hết|ngừng\s+(?:bán|kinh\s+doanh)|khuyến\s*mãi|đồng|vnđ|vnd)\b/iu', $reply)) {
            return false;
        }
        if (preg_match('/(?:một|hai|ba|bốn|bốn|năm|sáu|bảy|tám|chín|mười|trăm|nghìn|triệu|tỷ)\s*(?:triệu|nghìn|đồng|đ|vnđ|vnd|k|cái|chiếc|sản\s*phẩm|sp|%)\b/iu', $reply)) {
            return false;
        }
        if (preg_match('/\b\d+\s*(?:cái|chiếc|sản\s*phẩm|sp|%)\b/iu', $reply)) {
            return false;
        }
        if (preg_match('/\b(?:tồn|còn|hết|có)\b[^.\n]{0,12}?\b\d+/iu', $reply)) {
            return false;
        }

        return true;
    }

    private function parseMentionedNumber(string $match): float
    {
        $lower = mb_strtolower($match);
        $number = (float) str_replace('.', '', preg_replace('/[^\d,]/u', '', $lower));
        if (str_contains($lower, 'triệu')) {
            return $number * 1000000;
        }
        if (str_contains($lower, 'nghìn') || str_contains($lower, 'k')) {
            return $number * 1000;
        }

        return (float) str_replace('.', '', preg_replace('/[^\d]/u', '', $lower));
    }

    private function ruleBasedReply(string $message, string $lower, ?User $user, array $context): string
    {
        $shop = $context['shop'];

        // Tra cứu đơn: chỉ đơn của chính user đã đăng nhập.
        if ($context['order_lookup_requested']) {
            if (! $user) {
                return 'Bạn vui lòng đăng nhập để tra cứu đơn hàng của mình. Mình không thể xem đơn khi chưa xác thực tài khoản.';
            }
            if (preg_match('/\b(ORD-[A-Z0-9-]+)\b/i', $message, $match)) {
                if ($context['orders'] === []) {
                    return "Mình không tìm thấy đơn hàng {$match[1]} thuộc tài khoản của bạn. Bạn kiểm tra lại mã đơn hoặc vào mục Đơn hàng của tôi nhé.";
                }
            }
            if ($context['orders'] === []) {
                return 'Tài khoản của bạn hiện chưa có đơn hàng nào.';
            }
            $lines = collect($context['orders'])->map(fn ($order) => "- {$order['code']}: {$order['status']}, thanh toán {$order['payment_status']}, tổng ".number_format($order['total'], 0, ',', '.')."đ ({$order['items_count']} sản phẩm)")->implode("\n");

            return "Đơn hàng của bạn:\n".$lines;
        }

        // Thông tin shop / chính sách.
        if (preg_match('/(địa chỉ|dia chi|số điện thoại|so dien thoai|hotline|giờ (mở|hoạt động)|gio (mo|hoat dong)|ở đâu|o dau|liên hệ|lien he|thông tin shop|thong tin shop)/iu', $lower)) {
            return "{$shop['name']}\n- Địa chỉ: {$shop['address']}\n- Điện thoại: {$shop['phone']}\n- Email: {$shop['email']}\n- Giờ mở cửa: {$shop['hours']}";
        }
        if (preg_match('/(giao hàng|giao hang|vận chuyển|van chuyen|ship|phí giao|phi giao)/iu', $lower)) {
            return ($shop['shipping_note'] ?? 'Giao hàng toàn quốc.')."\nĐịa chỉ shop: {$shop['address']} · Hotline: {$shop['phone']}";
        }
        if (preg_match('/(đổi trả|doi tra|bảo hành|bao hanh|hoàn tiền|hoan tien)/iu', $lower)) {
            return $context['policy']['return'];
        }
        if (preg_match('/(cách đặt hàng|cach dat hang|đặt hàng|dat hang|làm sao để mua|lam sao de mua|quy trình mua|quy trinh mua|thanh toán|thanh toan)/iu', $lower)) {
            return "Cách đặt hàng tại {$shop['name']}:\n- {$context['policy']['ordering']}\n- Hỗ trợ: {$shop['phone']} · {$shop['address']}";
        }

        // Sản phẩm: chỉ dùng dữ liệu thật từ DB và chỉ gợi ý sản phẩm còn hàng.
        if ($context['products'] !== []) {
            return "Mình tìm thấy sản phẩm phù hợp trong dữ liệu cửa hàng:\n".$this->formatProductLines($context['products'])."\nBạn cho mình biết tầm giá hoặc nhu cầu cụ thể để lọc kỹ hơn nhé.";
        }

        if ($this->wantsProductAdvice($lower)) {
            return 'Mình chưa tìm thấy sản phẩm phù hợp còn hàng trong dữ liệu cửa hàng. Bạn thử giảm bộ lọc hoặc cho mình tầm giá/thương hiệu khác nhé. Nếu cần tư vấn thêm, bạn liên hệ shop qua '.$context['policy']['contact'].'.';
        }

        if (preg_match('/(xin chào|chào|xin chao|hello|hi\b|hey)/iu', $lower)) {
            return 'Xin chào! Mình là Badminton Assistant. Mình có thể tư vấn vợt/giày/phụ kiện theo tầm giá, thương hiệu, thông tin shop và tra cứu đơn hàng của chính bạn (khi đã đăng nhập).';
        }

        return 'Mình chỉ hỗ trợ tư vấn sản phẩm, giá, tồn kho, thông tin/chính sách của Badminton Shop và tra cứu đơn hàng của tài khoản bạn. Bạn có thể hỏi ví dụ: "Tư vấn vợt Yonex dưới 5 triệu" hoặc "Kiểm tra đơn ORD-DEMO-0001". Nếu câu hỏi ngoài phạm vi, vui lòng liên hệ shop qua '.$shop['phone'].' · '.$shop['address'].' để được hỗ trợ thêm.';
    }

    private function askAi(string $message, array $context): ?string
    {
        $cfg = $this->aiConfig();
        try {
            $response = Http::withToken($cfg['api_key'])
                ->acceptJson()
                ->connectTimeout(min(3, $cfg['timeout']))
                ->timeout($cfg['timeout'])
                ->post(rtrim($cfg['base_url'], '/').'/chat/completions', [
                    'model' => $cfg['model'],
                    'temperature' => 0.2,
                    'max_tokens' => 400,
                    'messages' => [
                        ['role' => 'system', 'content' => $this->systemPrompt($context)],
                        ['role' => 'user', 'content' => $message],
                    ],
                ]);

            if (! $response->successful()) {
                return null;
            }
            $text = data_get($response->json(), 'choices.0.message.content');

            return is_string($text) && trim($text) !== '' ? trim($text) : null;
        } catch (Throwable) {
            // Lỗi mạng/timeout/provider: trả fallback rule-based, không lộ chi tiết/khóa.
            return null;
        }
    }

    private function systemPrompt(array $context): string
    {
        $data = json_encode([
            'shop' => $context['shop'],
            'policy' => $context['policy'],
            'products' => $context['products'],
            'orders_of_current_user' => $context['orders'],
        ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

        return 'Bạn là Badminton Assistant. CHỈ trả lời dựa trên DỮ LIỆU JSON bên dưới. '
            .'Không bịa giá, tồn kho, khuyến mãi hay đơn hàng. Nếu dữ liệu không có sản phẩm/đơn phù hợp, hãy nói chưa tìm thấy và đề nghị người dùng đổi bộ lọc. '
            .'Không tiết lộ đơn của người khác; chỉ đơn trong orders_of_current_user thuộc người đang đăng nhập. '
            ."Khi gợi ý sản phẩm, nêu tên, giá, tình trạng tồn và link dạng /products/slug từ dữ liệu. Trả lời tiếng Việt ngắn gọn.\nDỮ LIỆU: ".$data;
    }

    private function aiConfig(): array
    {
        // Chỉ đọc từ config đã cache (services.chatbot), không gọi env() lúc runtime.
        $cfg = config('services.chatbot', []);
        $cfg = is_array($cfg) ? $cfg : [];

        return [
            'api_key' => trim((string) ($cfg['api_key'] ?? '')),
            'base_url' => rtrim((string) ($cfg['base_url'] ?? 'https://api.openai.com/v1'), '/'),
            'model' => (string) ($cfg['model'] ?? 'gpt-4o-mini'),
            'timeout' => max(1, (int) ($cfg['timeout'] ?? 8)),
            'provider' => (string) ($cfg['provider'] ?? 'openai'),
        ];
    }
}
