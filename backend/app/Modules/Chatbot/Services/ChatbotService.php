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
    public function __construct(private readonly BadmintonKnowledgeBase $knowledge = new BadmintonKnowledgeBase())
    {
    }

    /**
     * Trả lời tin nhắn chatbot dựa trên dữ liệu thật của cửa hàng.
     * Không bao giờ gửi khóa API ra response và không bịa giá/tồn/đơn.
     */
    public function respond(string $message, ?User $user, array $history = [], array $attachments = []): array
    {
        $message = trim($message);
        $publicAttachments = array_map(fn (array $a) => [
            'name' => $a['name'] ?? 'file',
            'mime' => $a['mime'] ?? 'application/octet-stream',
            'size' => (int) ($a['size'] ?? 0),
            'kind' => $a['kind'] ?? 'file',
        ], $attachments);

        $attachmentsOnly = $message === '' && $attachments !== [];
        $effectiveMessage = $message !== ''
            ? $message
            : 'Khách hàng vừa gửi tệp đính kèm.';
        $lower = mb_strtolower($effectiveMessage);
        $cleanHistory = $this->sanitizeHistory($history);
        $context = $this->buildContext($effectiveMessage, $lower, $user, $cleanHistory, $publicAttachments, $attachmentsOnly);

        // Dữ liệu đơn hàng luôn trả lời tất định từ DB, không đi qua AI để tránh provider bịa/lộ đơn.
        if ($context['order_lookup_requested']) {
            return [
                'reply' => $this->ruleBasedReply($effectiveMessage, $lower, $user, $context),
                'mode' => 'rule-based',
                'products' => $context['products'],
                'orders' => $context['orders'],
                'attachments' => $publicAttachments,
            ];
        }

        // Hỏi giá/tồn kho cụ thể: luôn trả dữ liệu DB tất định, không để AI tự nêu số/trạng thái.
        if ($context['price_or_stock_question'] && $attachments === []) {
            return [
                'reply' => $this->ruleBasedReply($effectiveMessage, $lower, $user, $context),
                'mode' => 'rule-based',
                'products' => $context['products'],
                'orders' => $context['orders'],
                'attachments' => $publicAttachments,
            ];
        }

        // Lọc theo ngân sách (có min/max) mà không có sản phẩm nào khớp trong DB: trả tất định, tránh AI gợi ý mẫu vượt ngân sách.
        if ($context['unmatched_budget_filter'] && $attachments === []) {
            return [
                'reply' => $this->unmatchedBudgetReply($context),
                'mode' => 'rule-based',
                'products' => [],
                'orders' => $context['orders'],
                'attachments' => $publicAttachments,
            ];
        }

        if ($this->aiConfig()['api_key'] === '' && $attachments === [] && str_contains($lower, 'vợt') && preg_match('/nâng cao|tấn công|phòng thủ|tay mạnh|tay yếu/u', $lower)) {
            return [
                'reply' => app(Advisor::class)->chat($lower),
                'mode' => 'rule-based',
                'products' => $context['products'],
                'orders' => [],
                'attachments' => $publicAttachments,
            ];
        }

        $aiConfigured = $this->aiConfig()['api_key'] !== '';
        $reply = $aiConfigured ? $this->askAi($effectiveMessage, $context, $cleanHistory, $attachments) : null;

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
                'attachments' => $publicAttachments,
            ];
        }

        return [
            'reply' => $this->ruleBasedReply($effectiveMessage, $lower, $user, $context),
            'mode' => $aiConfigured ? 'fallback' : 'rule-based',
            'products' => $context['products'],
            'orders' => $context['orders'],
            'attachments' => $publicAttachments,
        ];
    }

    private function buildContext(string $message, string $lower, ?User $user, array $history = [], array $publicAttachments = [], bool $attachmentsOnly = false): array
    {
        $shop = config('shop.info', [
            'name' => 'Badminton Shop',
            'address' => '105 đường 3/2, Hải Châu, Đà Nẵng',
            'phone' => '0345678989',
            'email' => 'support@badminton.local',
            'hours' => '08:00 - 21:00 (Thứ 2 - Chủ nhật)',
            'shipping_note' => 'Giao hàng toàn quốc, miễn phí cho đơn từ 1.000.000đ.',
        ]);

        $products = $attachmentsOnly ? [] : $this->findProducts($message, $lower, $history);
        $orders = $this->findOrders($message, $user);
        $budget = $this->parsePriceRange($lower);
        $budgetNumbers = array_values(array_filter(
            [$budget['min'], $budget['max']],
            fn ($v) => $v !== null && $v > 0
        ));
        $policyNumbers = $this->extractPolicyNumbers($shop);
        $unmatchedBudgetFilter = $budgetNumbers !== []
            && $products === []
            && ! $this->knowledge->isNonShoppingScenario($lower)
            && $this->wantsProductAdvice($lower);
        $nearestInStock = $unmatchedBudgetFilter ? $this->findNearestInStockProduct($lower) : null;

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
            'budget' => $budget,
            'budget_numbers' => $budgetNumbers,
            'policy_numbers' => $policyNumbers,
            'unmatched_budget_filter' => $unmatchedBudgetFilter,
            'nearest_in_stock' => $nearestInStock,
            'catalog_overview' => $this->buildCatalogOverview(),
            'knowledge_core' => $this->knowledge->coreGuidelines(),
            'knowledge_playbooks' => $this->knowledge->matchPlaybooks($lower, $history),
            'attachments' => $publicAttachments,
            'attachments_only' => $attachmentsOnly,
            'orders' => $orders,
            'order_lookup_requested' => $this->wantsOrderLookup($lower) || $orders !== [],
            'price_or_stock_question' => $this->wantsPriceOrStockCheck($lower),
            'authenticated' => $user !== null,
        ];
    }

    private function findProducts(string $message, string $lower, array $history = []): array
    {
        $isPriceOrStock = $this->wantsPriceOrStockCheck($lower);
        $directMatches = $this->findDirectNamedProducts($lower);

        if ($directMatches->isEmpty() && $history !== [] && $this->looksLikeProductFollowUp($lower)) {
            $recentText = mb_strtolower(collect($history)->slice(-4)->pluck('content')->implode(' '));
            $directMatches = $this->findDirectNamedProducts($recentText);
        }

        if ($directMatches->isNotEmpty()) {
            $selected = $isPriceOrStock
                ? $directMatches
                : $directMatches->filter(fn (array $p) => $p['stock'] > 0)->values();

            // Nếu khách chỉ gõ tên sản phẩm cụ thể nhưng đang hết hàng, vẫn trả thông tin tồn = 0 để báo tạm hết hàng.
            if ($selected->isEmpty()) {
                $selected = $directMatches;
            }

            return $selected->take(5)->map(function (array $product) {
                unset($product['description'], $product['_score']);

                return $product;
            })->all();
        }

        if ($this->knowledge->isNonShoppingScenario($lower)) {
            return [];
        }

        if (! $this->wantsProductAdvice($lower)) {
            return [];
        }

        $query = Product::query()
            ->with([
                'brand:id,name,slug',
                'category:id,name,slug',
                'variants' => fn ($variants) => $variants->where('is_active', true)->with('inventory'),
            ])
            ->where('status', 'active');

        $brand = Brand::where('is_active', true)->get()
            ->first(fn (Brand $b) => str_contains($lower, mb_strtolower($b->name)));
        if ($brand) {
            $query->where('brand_id', $brand->id);
        }

        $category = Category::where('is_active', true)->get()
            ->first(fn (Category $c) => str_contains($lower, mb_strtolower($c->name)) || str_contains($lower, mb_strtolower($c->slug)));
        if (! $category) {
            // Ưu tiên phụ kiện/balo/túi trước "vợt" để "túi vợt" không bị ghép nhầm sang "vợt cầu lông".
            $keywords = [
                'balo' => 'balo', 'túi' => 'balo', 'tui ' => 'balo',
                'phụ kiện' => 'phu-kien', 'phu kien' => 'phu-kien', 'grip' => 'phu-kien', 'quấn cán' => 'phu-kien', 'cước' => 'phu-kien', 'cuoc' => 'phu-kien',
                'giày' => 'giay', 'giầy' => 'giay', 'giay' => 'giay',
                'ống cầu' => 'qua', 'quả cầu' => 'qua', 'qua cau' => 'qua',
                'áo' => 'ao', 'quần' => 'ao',
                'vợt' => 'vot', 'vot ' => 'vot',
            ];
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

        $level = $this->detectLevel($lower);

        // Nếu không có bất kỳ tiêu chí lọc cụ thể nào (hãng/danh mục/giá/trình độ) và không yêu cầu xem/gợi ý sản phẩm rõ ràng thì không đổ 5 SP ngẫu nhiên.
        if (! $brand && ! $category && $priceRange['min'] === null && $priceRange['max'] === null && $level === null
            && ! preg_match('/(?:tư\s*vấn|tu\s*van|gợi\s*ý|goi\s*y|sản\s*phẩm|san\s*pham|còn\s*hàng|con\s*hang|bán\s*chạy|ban\s*chay|mua\s*gì|mua\s*gi)/iu', $lower)) {
            return [];
        }

        $products = $query->orderByDesc('is_featured')
            ->orderBy('base_price')
            ->orderBy('id')
            ->limit(50)
            ->get();

        // Chỉ gợi ý sản phẩm còn hàng (tổng tồn các biến thể đang hoạt động > 0), đúng quy tắc gợi ý chung M14.
        $inStock = $products->map(fn (Product $product) => $this->formatProductRecord($product))
            ->filter(fn (array $product) => $product['stock'] > 0)
            ->values();

        if ($level !== null) {
            $matched = $inStock->filter(fn (array $product) => $this->matchesLevel($product, $level))->values();
            if ($matched->isNotEmpty()) {
                $inStock = $matched;
            }
        }

        return $inStock->take(3)->map(function (array $product) {
            unset($product['description']);

            return $product;
        })->all();
    }

    private function findDirectNamedProducts(string $lower)
    {
        $genericTokens = [
            'vợt', 'vot', 'giày', 'giay', 'giầy', 'cầu', 'cau', 'lông', 'long', 'áo', 'ao', 'quần', 'quan',
            'balo', 'túi', 'tui', 'phụ', 'phu', 'kiện', 'kien', 'sản', 'san', 'phẩm', 'pham',
            'yonex', 'victor', 'lining', 'li-ning', 'mizuno', 'badminton', 'shop', 'pro',
        ];

        $candidates = Product::query()
            ->with([
                'brand:id,name,slug',
                'category:id,name,slug',
                'variants' => fn ($variants) => $variants->where('is_active', true)->with('inventory'),
            ])
            ->where('status', 'active')
            ->get();

        $scored = [];
        foreach ($candidates as $product) {
            $score = 0;
            $nameLower = mb_strtolower($product->name);
            $slugLower = mb_strtolower($product->slug);
            $skuLower = mb_strtolower($product->sku);
            $slugSpaced = str_replace('-', ' ', $slugLower);

            if ($skuLower !== '' && strlen($skuLower) >= 3 && str_contains($lower, $skuLower)) {
                $score += 100;
            }
            if ($nameLower !== '' && str_contains($lower, $nameLower)) {
                $score += 90;
            } elseif ($slugSpaced !== '' && str_contains($lower, $slugSpaced)) {
                $score += 80;
            } else {
                $rawTokens = preg_split('/[\s\-_\/]+/u', $nameLower, -1, PREG_SPLIT_NO_EMPTY) ?: [];
                $distinctive = array_values(array_filter(
                    $rawTokens,
                    fn (string $t) => mb_strlen($t) >= 2 && ! in_array($t, $genericTokens, true)
                ));
                if ($distinctive !== []) {
                    $matchedCount = 0;
                    $hasCodeTokenMatch = false;
                    foreach ($distinctive as $token) {
                        if (preg_match('/(?<![\p{L}\p{N}])'.preg_quote($token, '/').'(?![\p{L}\p{N}])/u', $lower)) {
                            $matchedCount++;
                            if (preg_match('/\d/', $token)) {
                                $hasCodeTokenMatch = true;
                            }
                        }
                    }
                    if ($matchedCount >= 2 || ($matchedCount === 1 && ($hasCodeTokenMatch || count($distinctive) === 1))) {
                        $score += 40 + ($matchedCount * 15) + ($hasCodeTokenMatch ? 15 : 0);
                    }
                }
            }

            if ($score > 0) {
                $record = $this->formatProductRecord($product);
                $record['_score'] = $score;
                $scored[] = $record;
            }
        }

        return collect($scored)
            ->sortBy([
                ['_score', 'desc'],
                fn (array $a, array $b) => ($b['stock'] > 0 ? 1 : 0) <=> ($a['stock'] > 0 ? 1 : 0),
                ['price', 'asc'],
            ])
            ->values();
    }

    private function formatProductRecord(Product $product): array
    {
        $stock = (int) $product->variants
            ->filter(fn ($variant) => $variant->is_active !== false)
            ->sum(fn ($variant) => (int) ($variant->inventory?->quantity ?? 0));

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
        if (preg_match('/(?<![\p{L}\p{N}])(?:vợt|vot|giày|giầy|giay|quả\s*cầu|ống\s*cầu|qua\s*cau|ong\s*cau|áo|quần|balo|túi|tui|phụ\s*kiện|phu\s*kien|grip|quấn\s*cán|cước|cuoc|sản\s*phẩm|san\s*pham|giá|gia\s+(?:bao|từ|dưới|trên|tầm)|tầm\s*gia|tồn\s*kho|ton\s*kho|còn\s*hàng|con\s*hang|tư\s*vấn|tu\s*van|gợi\s*ý|goi\s*y|mua|chọn|chon|yonex|victor|li-ning|lining|mizuno|dưới|duoi|trên|tren|triệu|trieu|nghìn|nghin)(?![\p{L}\p{N}])/iu', $lower)) {
            return true;
        }

        return false;
    }

    private function extractPolicyNumbers(array $shop): array
    {
        $numbers = [];
        $shippingNote = (string) ($shop['shipping_note'] ?? '');
        if (preg_match_all('/\b\d{1,3}(?:[.,]\d{3})+\b/', $shippingNote, $m)) {
            foreach ($m[0] as $raw) {
                $numbers[] = (float) str_replace(['.', ','], '', $raw);
            }
        }

        return array_values(array_unique($numbers));
    }

    private function findNearestInStockProduct(string $lower): ?array
    {
        $query = Product::query()
            ->with([
                'brand:id,name,slug',
                'category:id,name,slug',
                'variants' => fn ($variants) => $variants->where('is_active', true)->with('inventory'),
            ])
            ->where('status', 'active');

        $brand = Brand::where('is_active', true)->get()
            ->first(fn (Brand $b) => str_contains($lower, mb_strtolower($b->name)));
        if ($brand) {
            $query->where('brand_id', $brand->id);
        }

        $category = Category::where('is_active', true)->get()
            ->first(fn (Category $c) => str_contains($lower, mb_strtolower($c->name)) || str_contains($lower, mb_strtolower($c->slug)));
        if (! $category) {
            $keywords = [
                'balo' => 'balo', 'túi' => 'balo', 'phụ kiện' => 'phu-kien', 'cước' => 'phu-kien',
                'giày' => 'giay', 'giầy' => 'giay', 'ống cầu' => 'qua', 'quả cầu' => 'qua',
                'áo' => 'ao', 'quần' => 'ao', 'vợt' => 'vot',
            ];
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

        return $query->orderBy('base_price')->orderBy('id')->limit(20)->get()
            ->map(fn (Product $p) => $this->formatProductRecord($p))
            ->first(fn (array $p) => $p['stock'] > 0);
    }

    private function unmatchedBudgetReply(array $context): string
    {
        $budget = $context['budget'] ?? ['min' => null, 'max' => null];
        $rangeText = 'ngân sách bạn yêu cầu';
        if ($budget['min'] !== null && $budget['max'] !== null) {
            $rangeText = 'tầm '.number_format($budget['min'], 0, ',', '.').'đ – '.number_format($budget['max'], 0, ',', '.').'đ';
        } elseif ($budget['max'] !== null) {
            $rangeText = 'dưới '.number_format($budget['max'], 0, ',', '.').'đ';
        } elseif ($budget['min'] !== null) {
            $rangeText = 'trên '.number_format($budget['min'], 0, ',', '.').'đ';
        }

        $reply = "Hiện trong dữ liệu cửa hàng chưa có sản phẩm phù hợp còn hàng ở mức {$rangeText}.";
        $nearest = $context['nearest_in_stock'] ?? null;
        if (is_array($nearest)) {
            $price = number_format($nearest['price'], 0, ',', '.').'đ';
            $reply .= "\nMẫu gần nhất hiện còn hàng cùng nhóm là {$nearest['name']}: {$price}, còn {$nearest['stock']} sản phẩm — {$nearest['url']}.";
        }
        $reply .= "\nBạn có thể nới nhẹ ngân sách, chọn thương hiệu khác hoặc liên hệ shop qua {$context['policy']['contact']} để được tư vấn thêm nhé.";

        return $reply;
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

        // Loại trừ tên sản phẩm thật trong cửa hàng (vd: "Victor Auraspeed 90K") để mã model kết thúc bằng K không bị hiểu nhầm là giá tiền.
        $replyForPriceScan = $reply;
        $knownNames = collect($context['products'])
            ->merge($context['catalog_overview'] ?? [])
            ->pluck('name')
            ->filter(fn ($name) => is_string($name) && $name !== '')
            ->unique()
            ->sortByDesc(fn (string $name) => mb_strlen($name));
        foreach ($knownNames as $productName) {
            $replyForPriceScan = str_ireplace($productName, '', $replyForPriceScan);
        }

        // Mọi con số giá/tồn/tiền tệ trong câu AI phải khớp dữ liệu thật trong context (hoặc ngân sách khách nêu / ngưỡng chính sách shop).
        $allowedNumbers = array_values(array_unique(array_merge(
            array_map('floatval', $context['budget_numbers'] ?? []),
            array_map('floatval', $context['policy_numbers'] ?? []),
        )));
        foreach ($context['products'] as $product) {
            $allowedNumbers[] = (float) $product['price'];
            $allowedNumbers[] = (float) $product['stock'];
        }
        foreach ($context['orders'] as $order) {
            $allowedNumbers[] = (float) $order['total'];
            $allowedNumbers[] = (float) $order['items_count'];
        }
        if (preg_match_all('/\d[\d.,]*\s*(?:đ|vnd|triệu|nghìn|k)\b/iu', $replyForPriceScan, $matches)) {
            foreach ($matches[0] as $match) {
                if (! in_array($this->parseMentionedNumber($match), $allowedNumbers, true)) {
                    return false;
                }
            }
        }
        if (preg_match_all('/\b\d{1,3}(?:[.,]\d{3})+\b/', $replyForPriceScan, $matches)) {
            foreach ($matches[0] as $match) {
                $value = (float) str_replace(['.', ','], '', $match);
                if (! in_array($value, $allowedNumbers, true)) {
                    return false;
                }
            }
        }

        // Khẳng định giá/tồn/trạng thái bằng chữ hoặc số lượng không rõ đơn vị đều bị loại để fallback DB.
        // Cho phép cụm từ ngữ cảnh bình thường ("tồn đọng", "tồn tại", "đánh giá", "giá trị", "cộng đồng", "đồng thời", "đồng cảm").
        if (preg_match('/\b(?:(?<!đánh\s)giá(?:\s*bán|\s*niêm\s*yết)?(?!\s*trị\b)|tồn(?:\s*kho)?(?!\s*(?:đọng|tại)\b)|còn\s+hàng|hết\s+hàng|tạm\s+hết|ngừng\s+(?:bán|kinh\s+doanh)|khuyến\s*mãi|vnđ|vnd)\b/iu', $reply)) {
            return false;
        }
        if (preg_match_all('/(một|hai|ba|bốn|năm|sáu|bảy|tám|chín|mười|trăm|nghìn|triệu|tỷ)\s*(triệu|nghìn|đồng|đ|vnđ|vnd|k|%)\b/iu', $reply, $wordMatches, PREG_SET_ORDER)) {
            $wordValues = ['một' => 1, 'hai' => 2, 'ba' => 3, 'bốn' => 4, 'năm' => 5, 'sáu' => 6, 'bảy' => 7, 'tám' => 8, 'chín' => 9, 'mười' => 10];
            foreach ($wordMatches as $wm) {
                $wNum = mb_strtolower($wm[1]);
                $wUnit = mb_strtolower($wm[2]);
                $val = isset($wordValues[$wNum]) && $wUnit === 'triệu' ? (float) ($wordValues[$wNum] * 1000000) : null;
                if ($val === null || ! in_array($val, $allowedNumbers, true)) {
                    return false;
                }
            }
        }
        if (preg_match('/\b(?:tồn|còn|hết)\s+(?:một|hai|ba|bốn|năm|sáu|bảy|tám|chín|mười)\s*(?:cái|chiếc|sản\s*phẩm|sp)\b/iu', $reply)) {
            return false;
        }
        if (preg_match('/\b\d+\s*(?:cái|chiếc|sản\s*phẩm|sp)\b/iu', $reply)) {
            return false;
        }
        if (preg_match('/\b\d+\s*%(?!\s*chính\s*hãng\b)/iu', $reply)) {
            return false;
        }
        if (preg_match('/\b(?:tồn\s*kho|tồn)\b[^.\n]{0,12}?\b\d+\b/iu', $reply)) {
            return false;
        }
        if (preg_match('/\b(?:còn|hết)\s+\d+\b(?!\s*(?:u|g|mm|cm|kg|lbs|k|phiên\s*bản|mẫu|dòng|loại|yếu\s*tố|bước|cách)\b)/iu', $reply)) {
            return false;
        }

        return true;
    }

    private function parseMentionedNumber(string $match): float
    {
        $lower = mb_strtolower($match);
        if (! preg_match('/(\d+(?:[.,]\d+)*)/u', $lower, $m)) {
            return 0.0;
        }
        $raw = $m[1];
        $hasUnitMillion = str_contains($lower, 'triệu') || str_contains($lower, 'trieu');
        $hasUnitThousand = str_contains($lower, 'nghìn') || str_contains($lower, 'nghin') || preg_match('/\d\s*k\b/u', $lower);

        if ($hasUnitMillion || $hasUnitThousand) {
            // Số thập phân kiểu Việt/Anh trước đơn vị (vd: "2,5 triệu", "2.5 triệu", "450k").
            if (preg_match('/^\d+[.,]\d{1,2}$/', $raw)) {
                $number = (float) str_replace(',', '.', $raw);
            } else {
                $number = (float) str_replace(['.', ','], '', $raw);
            }

            return $hasUnitMillion ? $number * 1000000 : $number * 1000;
        }

        return (float) str_replace(['.', ','], '', $raw);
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

        if (! empty($context['attachments_only']) && ($context['attachments'] ?? []) !== []) {
            $names = collect($context['attachments'])->pluck('name')->implode(', ');

            return "Mình đã nhận tệp đính kèm ({$names}). Bạn nhắn thêm 1 câu ngắn cần shop kiểm tra gì (vết nứt, đứt cước, chọn vợt/size giày...) hoặc liên hệ {$shop['phone']} · {$shop['address']} nhé.";
        }

        // Các tình huống chuyên môn & sự cố đặc thù ưu tiên trả lời chi tiết trước câu chính sách chung (nứt khung, đứt cước, hàng lỗi, giao chậm, chọn size, mở shop, đau cổ tay, phân biệt hàng chính hãng).
        $domainFallback = $this->knowledge->fallbackAnswer($lower, $shop);
        if ($domainFallback !== null) {
            return $domainFallback;
        }

        // Thông tin shop / chính sách chung.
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

        // Sản phẩm: chỉ dùng dữ liệu thật từ DB; nếu tra cứu đích danh SP đang hết hàng thì báo rõ tạm hết hàng.
        if ($context['products'] !== []) {
            $allOutOfStock = collect($context['products'])->every(fn (array $p) => ($p['stock'] ?? 0) <= 0);
            if ($allOutOfStock) {
                return "Sản phẩm bạn hỏi hiện đang tạm hết hàng trong dữ liệu cửa hàng:\n"
                    .$this->formatProductLines($context['products'])
                    ."\nBạn có thể liên hệ shop qua {$context['policy']['contact']} hoặc hỏi thêm mẫu khác cùng tầm giá nhé.";
            }

            return "Mình tìm thấy sản phẩm phù hợp trong dữ liệu cửa hàng:\n".$this->formatProductLines($context['products'])."\nBạn cho mình biết tầm giá hoặc nhu cầu cụ thể để lọc kỹ hơn nhé.";
        }

        if ($this->wantsProductAdvice($lower)) {
            return 'Mình chưa tìm thấy sản phẩm phù hợp còn hàng trong dữ liệu cửa hàng. Bạn thử giảm bộ lọc hoặc cho mình tầm giá/thương hiệu khác nhé. Nếu cần tư vấn thêm, bạn liên hệ shop qua '.$context['policy']['contact'].'.';
        }

        if (($context['attachments'] ?? []) !== []) {
            $names = collect($context['attachments'])->pluck('name')->implode(', ');

            return "Mình đã nhận tệp đính kèm ({$names}). Bạn mô tả ngắn gọn vấn đề cần hỗ trợ (chọn vợt/giày, kiểm tra vết nứt, đứt cước hay đổi cỡ) hoặc liên hệ trực tiếp {$shop['phone']} · {$shop['address']} để nhân viên xem kỹ giúp bạn nhé.";
        }

        if (preg_match('/(?<![\p{L}\p{N}])(?:xin chào|chào|xin chao|hello|hi|hey)(?![\p{L}\p{N}])/iu', $lower)) {
            return 'Xin chào! Mình là Badminton Assistant. Mình có thể tư vấn vợt/giày/phụ kiện theo tầm giá, thương hiệu, thông tin shop và tra cứu đơn hàng của chính bạn (khi đã đăng nhập).';
        }

        return 'Mình chỉ hỗ trợ tư vấn sản phẩm, giá, tồn kho, thông tin/chính sách của Badminton Shop và tra cứu đơn hàng của tài khoản bạn. Bạn có thể hỏi ví dụ: "Tư vấn vợt Yonex dưới 5 triệu" hoặc "Kiểm tra đơn ORD-DEMO-0001". Nếu câu hỏi ngoài phạm vi, vui lòng liên hệ shop qua '.$shop['phone'].' · '.$shop['address'].' để được hỗ trợ thêm.';
    }

    private function sanitizeHistory(array $history): array
    {
        $clean = [];
        foreach (array_slice($history, -6) as $item) {
            if (! is_array($item)) {
                continue;
            }
            $role = $item['role'] ?? null;
            $content = trim((string) ($item['content'] ?? ''));
            if (! in_array($role, ['user', 'assistant'], true) || $content === '') {
                continue;
            }
            // Không đẩy đoạn bảng giá/tồn/mã đơn cũ vào history gửi AI để tránh nhiễu grounding.
            $content = preg_replace('/\n*Thông tin sản phẩm từ dữ liệu cửa hàng:.*$/us', '', $content) ?? $content;
            $content = trim($content);
            if ($content === '') {
                continue;
            }
            $clean[] = [
                'role' => $role,
                'content' => mb_substr($content, 0, 400),
            ];
        }

        return $clean;
    }

    private function looksLikeProductFollowUp(string $lower): bool
    {
        foreach ([
            'cây này', 'cay nay', 'cây đó', 'cay do', 'mẫu này', 'mau nay', 'mẫu đó', 'mau do',
            'đôi này', 'doi nay', 'đôi đó', 'doi do', 'nó ', ' em này', 'em đó',
            'so sánh', 'so sanh', 'đánh đôi', 'danh doi', 'đánh đơn', 'danh don',
            'nặng đầu', 'nang dau', 'nhẹ đầu', 'nhe dau', 'cổ tay', 'co tay',
            'hợp không', 'hop khong', 'có hợp', 'co hop', 'căng cước', 'cang cuoc', 'mấy kg', 'may kg',
        ] as $phrase) {
            if (str_contains($lower, $phrase)) {
                return true;
            }
        }

        return false;
    }

    private function buildCatalogOverview(): array
    {
        return Product::query()
            ->with([
                'brand:id,name',
                'category:id,name',
                'variants' => fn ($variants) => $variants->where('is_active', true)->with('inventory'),
            ])
            ->where('status', 'active')
            ->orderByDesc('is_featured')
            ->orderBy('id')
            ->limit(20)
            ->get()
            ->filter(function (Product $product) {
                $stock = (int) $product->variants
                    ->filter(fn ($variant) => $variant->is_active !== false)
                    ->sum(fn ($variant) => (int) ($variant->inventory?->quantity ?? 0));

                return $stock > 0;
            })
            ->map(fn (Product $product) => [
                'name' => $product->name,
                'brand' => $product->brand?->name,
                'category' => $product->category?->name,
                'specs' => $product->specs ?? [],
                'summary' => mb_substr(trim((string) ($product->short_description ?? '')), 0, 140),
            ])
            ->values()
            ->all();
    }

    private function askAi(string $message, array $context, array $history = [], array $attachments = []): ?string
    {
        $cfg = $this->aiConfig();
        $messages = [
            ['role' => 'system', 'content' => $this->systemPrompt($context)],
        ];
        foreach ($history as $turn) {
            $messages[] = $turn;
        }

        if ($attachments === []) {
            $messages[] = ['role' => 'user', 'content' => $message];
        } else {
            $summary = collect($attachments)->map(function (array $a) {
                if (($a['kind'] ?? '') === 'image' && empty($a['data_url'])) {
                    return "{$a['name']} (ảnh > 4MB, chưa thể hiển thị vào Vision — không đoán nội dung ảnh, hãy đề nghị khách gửi ảnh gọn dưới 4MB hoặc qua hotline)";
                }

                return "{$a['name']} ({$a['kind']}, {$a['mime']})";
            })->implode('; ');
            $parts = [
                ['type' => 'text', 'text' => $message."\n[Tệp đính kèm từ khách: {$summary}]"],
            ];
            foreach ($attachments as $a) {
                if (! empty($a['data_url']) && ($a['kind'] ?? '') === 'image') {
                    $parts[] = [
                        'type' => 'image_url',
                        'image_url' => ['url' => $a['data_url']],
                    ];
                }
            }
            $messages[] = ['role' => 'user', 'content' => $parts];
        }

        try {
            $response = Http::withToken($cfg['api_key'])
                ->acceptJson()
                ->connectTimeout(min(4, $cfg['timeout']))
                ->timeout($cfg['timeout'])
                ->post(rtrim($cfg['base_url'], '/').'/chat/completions', [
                    'model' => $cfg['model'],
                    'temperature' => 0.3,
                    'max_tokens' => 380,
                    'messages' => $messages,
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
        $matchedSummary = collect($context['products'])->map(fn (array $p) => [
            'name' => $p['name'],
            'brand' => $p['brand'],
            'category' => $p['category'],
            'specs' => $p['specs'] ?? [],
        ])->all();

        $data = json_encode([
            'shop' => $context['shop'],
            'policy' => $context['policy'],
            'matched_products' => $matchedSummary,
            'catalog_overview' => $context['catalog_overview'] ?? [],
            'badminton_knowledge' => $context['knowledge_core'] ?? [],
            'matched_playbooks' => $context['knowledge_playbooks'] ?? [],
            'orders_of_current_user' => $context['orders'],
        ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

        return "Bạn là Badminton Assistant — trợ lý AI chuyên biệt của Badminton Shop, am hiểu sâu cầu lông, vận hành shop và hỗ trợ khách hàng.\n"
            ."CHỈ tư vấn dựa trên chuyên môn cầu lông chuẩn xác và DỮ LIỆU JSON bên dưới (ưu tiên matched_products, catalog_overview, matched_playbooks; không bịa sản phẩm ngoài danh mục).\n"
            ."QUY TẮC BẮT BUỘC:\n"
            ."1. KHÔNG viết số tiền, không dùng các từ: 'giá', 'đồng', 'VNĐ', 'VND', 'tồn', 'còn hàng', 'hết hàng', 'tạm hết', 'ngừng bán', 'khuyến mãi', '%', hay số lượng đi kèm 'cái/chiếc/sản phẩm', cũng không tự gõ '/products/...' hay mã đơn 'ORD-...'. Hệ thống tự gắn thẻ sản phẩm kèm giá/tồn/link từ DB bên dưới.\n"
            ."2. NGẮN GỌN, ĐÚNG TRỌNG TÂM (rất quan trọng để khách không lười đọc): đi thẳng vào câu trả lời chính ngay câu đầu, KHÔNG rào đón hay kể lể dài dòng. Tối đa 3–4 câu ngắn hoặc 3 gạch đầu dòng súc tích (khoảng 50–100 từ). KHÔNG dùng LaTeX (\$...\$ hay \\text{}), viết thuần tiếng Việt (vd: 26.5 cm, 10.5 kg). Giọng thân thiện, lịch sự, chuyên nghiệp.\n"
            ."3. Tư vấn dụng cụ: nêu gọn 2–3 thông số then chốt (3U/4U/5U, cân bằng, độ cứng, mức căng kg), gợi ý tối đa 1–2 mẫu thật trong shop và 1 phụ kiện liên quan nếu khách hỏi.\n"
            ."4. Mở shop hoặc xử lý sự cố/khiếu nại (nhầm mẫu/size, hàng lỗi/trầy xước, nứt/gãy khung, đứt cước, giao chậm, nghi ngờ hàng giả, đau cổ tay): đồng cảm 1 câu ngắn rồi đưa 2–3 bước xử lý cốt lõi từ matched_playbooks. TUYỆT ĐỐI KHÔNG tự bịa số ngày giao (2-4 ngày), thời hạn đổi trả/bảo hành hay cam kết hoàn tiền ngoài chính sách — mời khách liên hệ hotline/địa chỉ trong shop.\n"
            ."5. Nếu khách gửi ảnh/video/tệp: với ảnh, nhận xét thẳng điều nhìn thấy trong ảnh và đưa lời khuyên cụ thể; CHỈ khẳng định tên hãng/model khi đọc thật rõ chữ hoặc logo trên ảnh — nếu không chắc chắn, tuyệt đối không đoán bừa theo catalog hay tự ghép thông số, hãy mô tả khách quan đặc điểm thấy được và mời khách chụp cận logo/tem/thân vợt. Với video/tài liệu chỉ có tên tệp, xác nhận đã nhận, trả lời đúng trọng tâm và gợi ý gửi qua hotline nếu cần nhân viên kiểm tra trực tiếp.\n"
            ."6. Câu hoàn toàn ngoài cầu lông/shop/đơn hàng (thời tiết, bóng đá, lập trình...): từ chối lịch sự đúng 1–2 câu kèm hotline/địa chỉ shop.\n"
            ."7. Không tiết lộ dữ liệu cá nhân hay đơn của người khác.\n"
            ."DỮ LIỆU: ".$data;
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
            'timeout' => max(1, (int) ($cfg['timeout'] ?? 12)),
            'provider' => (string) ($cfg['provider'] ?? 'openai'),
        ];
    }
}
