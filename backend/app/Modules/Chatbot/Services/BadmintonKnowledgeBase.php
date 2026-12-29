<?php

namespace App\Modules\Chatbot\Services;

/**
 * Kho tri thức chuyên môn dành riêng cho AI của Badminton Shop:
 * - Kỹ thuật & thông số dụng cụ cầu lông (vợt, cước, giày, cầu, phụ kiện)
 * - Kinh nghiệm mở & vận hành cửa hàng cầu lông thực tế
 * - Tư vấn sản phẩm liên quan / combo theo danh mục thật của shop
 * - Quy trình xử lý tình huống, sự cố & thắc mắc khách hàng
 *
 * Lưu ý an toàn: tuyệt đối không chứa số tiền hay số lượng tồn kho cứng để
 * không mâu thuẫn với cơ chế chống bịa dữ liệu (grounding guard).
 */
class BadmintonKnowledgeBase
{
    public function coreGuidelines(): array
    {
        return [
            'role' => 'Trợ lý chuyên môn riêng của Badminton Shop: am hiểu sâu dụng cụ cầu lông, kỹ thuật chơi, kinh nghiệm vận hành shop cầu lông và chăm sóc khách hàng tận tâm.',
            'racket_specs' => [
                'weight' => '5U (khoảng 75-79g: hợp người mới, nữ, lực cổ tay nhẹ); 4U (khoảng 80-84g: đa dụng nhất, linh hoạt đánh đôi và công thủ); 3U (khoảng 85-89g: đầm tay, uy lực smash mạnh, hợp đánh đơn hoặc người chơi lực cổ tay khỏe).',
                'grip' => 'G5 là cỡ cán phổ biến nhất với tay người Việt; G6 nhỏ hơn (dễ quấn thêm overgrip); G4 to hơn.',
                'balance' => 'Nhẹ đầu (dưới 290mm: tì đè lưới, phản tạt tốc độ); Cân bằng (290-295mm: công thủ toàn diện, điều cầu ổn định); Nặng đầu (trên 295mm: trợ lực đập cầu mạnh, ép sân cuối sân).',
                'shaft_flex' => 'Thân dẻo giúp trợ lực phông cầu sâu cho người mới; thân trung bình cân bằng giữa trợ lực và độ chính xác; thân cứng hoặc siêu cứng giữ mặt vợt ổn định khi vung nhanh cho người chơi trình độ khá trở lên.',
            ],
            'stringing_and_tension' => 'Người mới hoặc phong trào nhẹ nên căng khoảng 9.5-10.5 kg (21-23 lbs) để êm tay và bền cước; trung bình khá 10.5-11.5 kg (23-25 lbs); khá giỏi 11.5-12.5 kg trở lên tùy giới hạn khung vợt. Dây dày như Yonex BG65 bền bỉ cho tập luyện, dây mảnh hơn cho tiếng nổ và độ nảy cao hơn nhưng nhanh đứt hơn.',
            'related_combo_logic' => 'Khi khách chọn vợt, có thể gợi ý tự nhiên phụ kiện liên quan thật có trong catalog_overview như dây cước căng vợt, quấn cán chống trơn, ống cầu lông vũ, giày chuyên dụng đế cao su non bám sân hoặc balo/túi đựng vợt có ngăn cách nhiệt.',
        ];
    }

    /**
     * Chọn lọc các playbook chuyên sâu khớp trực tiếp câu hỏi của khách hàng
     * để bơm vào ngữ cảnh AI gọn nhẹ và trúng trọng tâm.
     */
    public function matchPlaybooks(string $lower, array $history = []): array
    {
        $combined = $lower;
        if ($history !== []) {
            $recent = mb_strtolower(collect($history)->slice(-2)->pluck('content')->implode(' '));
            $combined = trim($lower.' '.$recent);
        }

        $playbooks = [];

        if ($this->containsAny($combined, [
            'mở shop', 'mo shop', 'mở cửa hàng', 'mo cua hang', 'kinh doanh', 'nhập hàng', 'nhap hang',
            'bán hàng', 'ban hang', 'mặt bằng', 'mat bang', 'máy đan', 'may dan', 'máy căng', 'may cang',
            'vận hành', 'van hanh', 'nguồn hàng', 'nguon hang', 'khởi nghiệp', 'khoi nghiep', 'chủ shop', 'chu shop',
        ])) {
            $playbooks['shop_business_operations'] = [
                'title' => 'Kinh nghiệm mở & vận hành shop cầu lông thực tế',
                'pillars' => [
                    'Cơ cấu danh mục thông minh: chia rõ vợt theo nhóm mới chơi, phong trào và nâng cao; luôn có nhóm tiêu hao quay vòng nhanh như ống cầu lông, cước căng vợt, quấn cán và tất để tạo dòng khách quay lại đều đặn.',
                    'Dịch vụ căng vợt bằng máy điện tử là điểm giữ chân khách tốt nhất: căng chuẩn thông số, kiểm tra thay gen vợt định kỳ và tư vấn nâng cấp dụng cụ khi khách mang vợt tới đan.',
                    'Mặt bằng và kênh bán: ưu tiên gần cụm sân cầu lông, khu dân cư đông người chơi hoặc trường đại học; kết hợp cửa hàng cho cầm thử thực tế với bán trực tuyến, livestream tư vấn chọn vợt và chăm sóc các câu lạc bộ sân cầu.',
                    'Quản trị kho theo biến thể: quản lý tách bạch theo trọng lượng vợt (3U/4U/5U), cỡ cán (G4/G5/G6), màu sắc và bảng cỡ giày; tránh dồn vốn quá nhiều vào mẫu kén người chơi.',
                    'Uy tín hàng chính hãng và hậu mãi: nhập từ nhà phân phối rõ nguồn gốc, giữ nguyên tem bảo hành, minh bạch chính sách đổi cỡ và lưu lịch sử mức căng yêu thích của từng khách quen.',
                ],
            ];
        }

        if ($this->containsAny($combined, [
            'khiếu nại', 'khieu nai', 'bực', 'tệ', 'chậm', 'cham', 'nhầm', 'nham', 'sai mẫu', 'sai mau',
            'sai size', 'chật', 'chat', 'rộng', 'rong', 'lỗi', 'loi', 'nứt', 'nut', 'gãy', 'gay', 'hỏng', 'hong',
            'trầy', 'tray', 'xước', 'xuoc', 'móp', 'mop', 'vỡ', 'vo ', 'bẩn', 'ban ',
            'sập khung', 'sap khung', 'rách', 'rach', 'bong đế', 'bong de', 'hàng giả', 'hang gia', 'fake',
            'chính hãng', 'chinh hang', 'đổi trả', 'doi tra', 'bảo hành', 'bao hanh', 'hoàn tiền', 'hoan tien',
            'hủy đơn', 'huy don', 'đổi địa chỉ', 'doi dia chi', 'trễ', 'tre', 'thất lạc', 'that lac',
            'đau cổ tay', 'dau co tay', 'đau vai', 'dau vai', 'mỏi tay', 'moi tay', 'khuỷu tay', 'khuyu tay',
            'xử lý tình huống', 'xu ly tinh huong', 'thắc mắc', 'thac mac', 'phàn nàn', 'phan nan',
            'méo khung', 'meo khung', 'đứt cước', 'dut cuoc', 'đứt lưới', 'dut luoi',
            'mấy ngày', 'may ngay', 'bao lâu', 'bao lau', 'thanh toán', 'thanh toan',
        ])) {
            $playbooks['customer_issue_resolution'] = [
                'title' => 'Quy trình xử lý tình huống & thắc mắc khách hàng',
                'scenarios' => [
                    'wrong_item_or_size' => 'Khách nhận nhầm mẫu, nhầm thông số (3U/4U), hàng bị lỗi/trầy xước/móp hoặc giày chật/rộng: xin lỗi chân thành ngay, hướng dẫn giữ sản phẩm còn nguyên tem mác hộp chưa sử dụng ngoài sân, chụp ảnh/quay video mở hộp cùng hóa đơn hoặc mã đơn và liên hệ hotline shop để nhân viên kiểm tra hỗ trợ đổi (không tự hứa thời hạn hay hoàn tiền cố định).',
                    'cracked_frame_warranty' => 'Vợt nứt, sập hoặc gãy khung: giải thích minh bạch quy trình thẩm định bảo hành hãng (phân biệt lỗi kết cấu nhà sản xuất với va chạm sân hoặc căng vượt mức khung cho phép); dặn khách giữ nguyên hiện trạng lưới khi cần gửi hãng kiểm tra và mang kèm phiếu/hóa đơn tới shop (không tự hứa thời hạn bảo hành cố định).',
                    'broken_string' => 'Đứt cước khi đang đánh (không phải bảo hành khung): hướng dẫn cắt bỏ toàn bộ lưới đối xứng từ tâm ra ngoài ngay lập tức để giải phóng lực kéo lệch, tránh làm méo hoặc sập khung vợt; sau đó mang tới shop kiểm tra gen vợt trước khi căng lại.',
                    'authenticity_concern' => 'Khách nghi ngờ hàng giả: cam kết nguồn gốc chính hãng, hướng dẫn kiểm tra tem chống giả của nhà phân phối, mã khắc laser trên cán và thân vợt, độ sắc nét nước sơn/gen vợt và phiếu bảo hành chính thức.',
                    'shipping_or_order_issue' => 'Giao hàng chậm, hỏi thời gian giao, sai địa chỉ hoặc cần hủy đơn: đồng cảm và xin lỗi nếu đơn chậm; KHÔNG tự bịa số ngày giao cố định vì thời gian giao tùy khu vực và đơn vị vận chuyển; hướng dẫn đăng nhập kiểm tra trạng thái đơn hoặc nhắn hotline kèm mã đơn để nhân viên kiểm tra vận chuyển ngay.',
                    'payment_error' => 'Thanh toán bị lỗi: khuyên khách không bấm thanh toán lặp lại nhiều lần để tránh trừ trùng, chụp lại màn hình lỗi hoặc mã giao dịch và liên hệ hotline shop để nhân viên kiểm tra đối soát ngay.',
                    'wrist_or_shoulder_pain' => 'Khách phản hồi đánh bị đau cổ tay, mỏi vai hoặc cầu đi yếu: giải thích nguyên nhân thường do vợt quá cứng, quá nặng đầu, mức căng cước quá cao hoặc cỡ cán chưa vừa; khuyên nghỉ phục hồi, khởi động kỹ, hạ mức căng về 9.5-10.5 kg và ưu tiên dòng 4U/5U thân dẻo đến trung bình, điểm cân bằng dễ đánh.',
                ],
            ];
        }

        if ($this->containsAny($combined, [
            'cước', 'cuoc', 'lưới', 'luoi', 'căng', 'cang', 'đan vợt', 'dan vot', 'bg65', 'lbs', 'kg',
            'bảo quản', 'bao quan', 'gen vợt', 'gen vot', 'quấn cán', 'quan can', 'overgrip', 'trơn', 'mồ hôi',
        ])) {
            $playbooks['stringing_and_care'] = [
                'title' => 'Chuyên môn cước căng vợt, quấn cán & bảo quản vợt',
                'guidance' => [
                    'Chọn cước: dòng bền như Yonex BG65 rất hợp người mới, tập luyện nhiều và muốn tiết kiệm; dòng dây mảnh cho độ nảy và tiếng nổ tốt hơn nhưng nhanh xuống lực hoặc đứt hơn.',
                    'Chọn mức căng: ưu tiên lực cổ tay thay vì căng quá cao; căng vượt sức sẽ giảm điểm ngọt, cầu bay hụt và dễ chấn thương cổ tay/vai.',
                    'Bảo quản vợt: tránh để vợt trong cốp xe nắng nóng làm giòn nhựa và yếu khung, dùng bao hoặc balo cách nhiệt, kiểm tra gen nhựa định kỳ trước mỗi lần căng cước, thay quấn cán sau vài tuần để giữ độ bám tay.',
                ],
            ];
        }

        if ($this->containsAny($combined, [
            'giày', 'giay', 'giầy', 'size', 'cỡ chân', 'co chan', 'chân bè', 'chan be', 'lật cổ chân', 'lat co chan',
            'quả cầu', 'qua cau', 'ống cầu', 'ong cau', 'tốc độ 76', 'tốc độ 77', 'hấp cầu', 'hap cau',
            'balo', 'túi', 'tui', 'phụ kiện', 'phu kien', 'combo', 'liên quan', 'lien quan', 'mua kèm', 'mua kem',
        ])) {
            $playbooks['shoes_shuttle_and_combo'] = [
                'title' => 'Chọn giày, quả cầu & phụ kiện liên quan',
                'guidance' => [
                    'Chọn giày cầu lông: nên dùng giày chuyên dụng đế cao su non chống trượt và có thanh chống xoắn bảo vệ cổ chân; đo chân vào buổi chiều tối rồi cộng dư 0.5-1 cm để không đau mũi chân khi phanh gấp lên lưới (chân bè ưu tiên form Wide hoặc tăng nửa cỡ).',
                    'Chọn quả cầu lông vũ: thời tiết nóng/sân bí nên chọn tốc độ 76 để cầu không bay quá nhanh, trời mát/lạnh chọn tốc độ 77; có thể hấp nhẹ hơi nước trước buổi đánh giúp lông bền và khó gãy hơn.',
                    'Gợi ý mua kèm hợp lý từ danh mục cửa hàng: khách mua vợt thường cần thêm dây cước căng vợt, quấn cán chống trơn, ống cầu và balo có ngăn bảo vệ vợt; khách mua giày nên kết hợp tất thể thao dày và balo có ngăn giày riêng.',
                ],
            ];
        }

        if ($this->containsAny($combined, [
            'chọn vợt', 'chon vot', 'mới chơi', 'moi choi', 'người mới', 'nguoi moi', 'đánh đôi', 'danh doi',
            'đánh đơn', 'danh don', 'phản tạt', 'phan tat', 'đập cầu', 'dap cau', 'smash', 'so sánh', 'so sanh',
            'cổ tay', 'co tay', '3u', '4u', '5u', 'nặng đầu', 'nang dau', 'nhẹ đầu', 'nhe dau', 'thân cứng', 'than cung',
            'công thủ', 'cong thu', 'điều cầu', 'dieu cau', 'phòng thủ', 'phong thu', 'tấn công', 'tan cong',
        ])) {
            $playbooks['racket_selection_and_specs'] = [
                'title' => 'Tư vấn chọn vợt theo trình độ & lối đánh',
                'guidance' => [
                    'Người mới hoặc lực cổ tay nhẹ: ưu tiên vợt 4U hoặc 5U, thân dẻo đến trung bình, điểm cân bằng để dễ làm quen kỹ thuật và hạn chế mỏi cổ tay.',
                    'Đánh đôi đứng lưới, thích phản tạt nhanh và phòng thủ linh hoạt: ưu tiên vợt cân bằng hoặc hơi nhẹ đầu, khung khí động học tốc độ vung nhanh.',
                    'Đánh đơn hoặc đánh đôi đứng cầu sau thiên đập cầu: ưu tiên vợt nặng đầu, thân trung bình cứng đến siêu cứng để tối ưu lực smash cắm sâu (cần cổ tay khỏe).',
                    'Luôn ưu tiên giới thiệu các mẫu phù hợp thật có trong matched_products hoặc catalog_overview của Badminton Shop.',
                ],
            ];
        }

        return $playbooks;
    }

    /**
     * Câu trả lời dự phòng có ích khi chưa cấu hình AI hoặc provider lỗi,
     * đảm bảo các câu hỏi chuyên môn cầu lông / mở shop / xử lý tình huống vẫn được giải đáp tốt.
     */
    public function fallbackAnswer(string $lower, array $shop): ?string
    {
        $contact = trim(($shop['phone'] ?? '').' · '.($shop['address'] ?? ''), ' ·');

        if ($this->containsAny($lower, ['mở shop', 'mo shop', 'mở cửa hàng', 'mo cua hang', 'kinh doanh cầu lông', 'kinh doanh cau long', 'kinh nghiệm bán', 'kinh nghiem ban'])) {
            return "Kinh nghiệm mở và vận hành shop cầu lông hiệu quả:\n"
                ."- Cơ cấu hàng hợp lý: chia vợt theo các nhóm người mới, phong trào, nâng cao và luôn duy trì nhóm tiêu hao quay vòng nhanh (ống cầu, cước, quấn cán, tất).\n"
                ."- Lấy dịch vụ căng vợt máy điện tử làm điểm giữ chân khách quay lại thường xuyên, kết hợp kiểm tra gen vợt và tư vấn nâng cấp dụng cụ.\n"
                ."- Chọn mặt bằng gần cụm sân cầu hoặc khu dân cư, kết hợp bán online, quản lý tồn theo biến thể (3U/4U, cỡ cán, cỡ giày) và cam kết nguồn hàng chính hãng.\n"
                ."Bạn muốn mình phân tích sâu thêm phần cơ cấu hàng hóa, dịch vụ căng vợt hay quản lý kho?";
        }

        if ($this->containsAny($lower, ['đứt cước', 'dut cuoc', 'đứt lưới', 'dut luoi'])) {
            return "Khi vợt bị đứt cước lúc đang đánh, bạn nên cắt bỏ toàn bộ phần lưới còn lại theo hướng đối xứng từ tâm ra ngoài ngay để tránh lực kéo lệch làm méo hoặc sập khung vợt. Nếu nghi vợt bị nứt khung cần gửi thẩm định bảo hành hãng, hãy giữ nguyên hiện trạng lưới và mang kèm hóa đơn tới {$shop['name']} ({$contact}) để nhân viên kiểm tra trước nhé.";
        }

        if (preg_match('/(giao\s*hàng|giao\s*hang|vận\s*chuyển|van\s*chuyen).{0,16}(chậm|cham|trễ|tre|lâu|lau|mấy\s*ngày|may\s*ngay|bao\s*lâu|bao\s*lau)/iu', $lower)
            || $this->containsAny($lower, ['giao chậm', 'giao cham', 'giao trễ', 'giao tre', 'thất lạc', 'that lac'])) {
            return "Rất xin lỗi bạn nếu đơn hàng giao chậm hơn mong đợi! Thời gian giao hàng thực tế phụ thuộc khu vực nhận hàng và đơn vị vận chuyển (shop không cam kết cố định số ngày nếu chưa kiểm tra vận đơn). Bạn có thể đăng nhập để tra cứu trực tiếp đơn hàng của mình hoặc nhắn ngay {$contact} kèm mã đơn để nhân viên kiểm tra tiến độ vận chuyển giúp bạn nhé.";
        }

        if (preg_match('/(thanh\s*toán|thanh\s*toan).{0,12}(bị\s*lỗi|bi\s*loi|lỗi|loi|không\s*được|khong\s*duoc|thất\s*bại|that\s*bai)/iu', $lower)) {
            return "Rất tiếc vì giao dịch thanh toán gặp sự cố! Bạn vui lòng không bấm thanh toán lặp lại nhiều lần để tránh trừ trùng, chụp lại ảnh thông báo lỗi/mã giao dịch và liên hệ ngay {$contact} để nhân viên Badminton Shop kiểm tra đối soát giúp bạn nhé.";
        }

        if (preg_match('/(hàng|hang|sản\s*phẩm|san\s*pham|vợt|vot|giày|giay).{0,12}(bị\s*lỗi|bi\s*loi|lỗi|loi|hỏng|hong|rách|rach|bong\s*đế|bong\s*de|trầy|tray|xước|xuoc|móp|mop)/iu', $lower)
            || $this->containsAny($lower, ['nứt khung', 'nut khung', 'gãy vợt', 'gay vot', 'gãy khung', 'gay khung', 'sập khung', 'sap khung', 'nhầm mẫu', 'nham mau', 'sai size', 'sai mẫu', 'sai mau', 'nhầm size', 'nham size', 'bị chật', 'bi chat', 'hơi chật', 'hoi chat', 'bị rộng', 'bi rong', 'hơi rộng', 'hoi rong', 'khiếu nại', 'khieu nai', 'trầy', 'tray', 'xước', 'xuoc', 'móp', 'mop'])) {
            return "Rất xin lỗi bạn vì trải nghiệm chưa trọn vẹn! Bạn vui lòng giữ nguyên tình trạng sản phẩm (tem mác, hộp, chưa đánh nếu đổi cỡ/mẫu; giữ nguyên lưới nếu cần thẩm định bảo hành khung), chụp ảnh/video kèm hóa đơn hoặc mã đơn và liên hệ ngay {$contact} để nhân viên Badminton Shop kiểm tra và hướng dẫn xử lý theo chính sách cửa hàng nhé.";
        }

        if (preg_match('/(chọn\s*size|chon\s*size|size\s*giày|size\s*giay|cỡ\s*giày|co\s*giay|đo\s*chân|do\s*chan|\d+(?:[.,]\d+)?\s*cm)/iu', $lower)) {
            return "Cách chọn size giày cầu lông chuẩn để tránh đau mũi chân khi phanh gấp lên lưới:\n"
                ."- Đo chiều dài bàn chân vào buổi chiều tối (lúc chân giãn tối đa) từ gót tới ngón dài nhất, sau đó cộng dư 0.5–1 cm.\n"
                ."- Nếu bàn chân bè ngang, nên ưu tiên form Wide hoặc tăng thêm nửa size so với bảng quy đổi chuẩn.\n"
                ."- Mỗi hãng (Yonex, Victor, Li-Ning, Mizuno) có form mũi hơi khác nhau; bạn có thể nhắn số đo chiều dài + form chân (thon/bè) hoặc liên hệ {$contact} để nhân viên đối chiếu bảng size chính xác nhé.";
        }

        if ($this->containsAny($lower, ['đau cổ tay', 'dau co tay', 'đau vai', 'dau vai', 'mỏi tay', 'moi tay'])) {
            return "Đánh cầu bị đau cổ tay hoặc mỏi vai thường do vợt quá cứng/nặng đầu so với lực tay, mức căng cước hơi cao hoặc cỡ cán chưa vừa. Bạn nên nghỉ phục hồi, khởi động kỹ trước khi đánh, hạ mức căng về khoảng 9.5–10.5 kg và ưu tiên dòng vợt 4U/5U thân dẻo–trung bình cân bằng để dễ trợ lực hơn nhé.";
        }

        if ($this->containsAny($lower, ['hàng giả', 'hang gia', 'fake', 'phân biệt vợt', 'phan biet vot', 'chính hãng', 'chinh hang'])) {
            return "Để nhận biết vợt cầu lông chính hãng, bạn nên kiểm tra tem chống giả của nhà phân phối, mã khắc laser sắc nét trên thân và cán vợt, chất lượng nước sơn/gen nhựa và phiếu bảo hành kèm hóa đơn tại cửa hàng uy tín. Nếu cần kiểm tra thông tin sản phẩm của Badminton Shop, bạn có thể liên hệ {$contact}.";
        }

        return null;
    }

    public function isNonShoppingScenario(string $lower): bool
    {
        if (preg_match('/(giao\s*hàng|giao\s*hang|vận\s*chuyển|van\s*chuyen).{0,16}(chậm|cham|trễ|tre|lâu|lau|mấy\s*ngày|may\s*ngay|bao\s*lâu|bao\s*lau)/iu', $lower)) {
            return true;
        }
        if (preg_match('/(hàng|hang|sản\s*phẩm|san\s*pham|đồ|do|vợt|vot|giày|giay).{0,12}(bị\s*lỗi|bi\s*loi|lỗi|loi|hỏng|hong|rách|rach|bong\s*đế|bong\s*de|trầy|tray|xước|xuoc|móp|mop)/iu', $lower)) {
            return true;
        }
        if (preg_match('/(thanh\s*toán|thanh\s*toan).{0,12}(bị\s*lỗi|bi\s*loi|lỗi|loi|không\s*được|khong\s*duoc|thất\s*bại|that\s*bai)/iu', $lower)) {
            return true;
        }
        if (preg_match('/(chọn\s*size|chon\s*size|size\s*giày|size\s*giay|cỡ\s*giày|co\s*giay|đo\s*chân|do\s*chan)/iu', $lower)) {
            return true;
        }

        return $this->containsAny($lower, [
            'mở shop', 'mo shop', 'mở cửa hàng', 'mo cua hang', 'kinh doanh', 'khởi nghiệp', 'khoi nghiep',
            'nhập hàng', 'nhap hang', 'mặt bằng', 'mat bang', 'vận hành', 'van hanh',
            'đứt cước', 'dut cuoc', 'đứt lưới', 'dut luoi', 'nứt khung', 'nut khung', 'gãy vợt', 'gay vot',
            'gãy khung', 'gay khung', 'sập khung', 'sap khung', 'méo khung', 'meo khung',
            'khiếu nại', 'khieu nai', 'nhầm mẫu', 'nham mau', 'sai mẫu', 'sai mau', 'sai size', 'nhầm size', 'nham size',
            'bị chật', 'bi chat', 'hơi chật', 'hoi chat', 'bị rộng', 'bi rong', 'hơi rộng', 'hoi rong',
            'trầy', 'tray', 'xước', 'xuoc', 'móp', 'mop',
            'đổi trả', 'doi tra', 'bảo hành', 'bao hanh', 'hoàn tiền', 'hoan tien',
            'hàng giả', 'hang gia', 'fake', 'chính hãng', 'chinh hang',
            'đau cổ tay', 'dau co tay', 'đau vai', 'dau vai', 'mỏi tay', 'moi tay', 'khuỷu tay', 'khuyu tay',
            'giao chậm', 'giao cham', 'giao trễ', 'giao tre', 'thất lạc', 'that lac', 'hủy đơn', 'huy don',
        ]);
    }

    private function containsAny(string $haystack, array $needles): bool
    {
        foreach ($needles as $needle) {
            if (str_contains($haystack, $needle)) {
                return true;
            }
        }

        return false;
    }
}
