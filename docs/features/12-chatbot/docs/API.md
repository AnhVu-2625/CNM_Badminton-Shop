# M12 — Hợp đồng API Chatbot trợ lý

- **Prefix:** `/api/v1`
- **Actor:** Khách vãng lai, Khách hàng (đã đăng nhập), Nhân viên/Admin (dùng như khách hàng, chỉ thấy đơn của chính mình).
- **Xác thực:** endpoint công khai; nếu gửi kèm `Authorization: Bearer <sanctum token>` thì backend xác định user hiện tại để tra cứu đơn của chính họ.
- **Giới hạn:** `30 request / phút / IP` (middleware `throttle:30,1`). Vượt giới hạn trả `429`.
- **Khóa AI:** module **chỉ đọc** từ `config('services.chatbot')` (không gọi `env()` lúc runtime nên an toàn với `php artisan config:cache`). Không bao giờ trả khóa ra response.
  - **Cấu hình provider (OpenAI / Gemini OpenAI-compatible):** khối `services.chatbot` đã khai báo trong `backend/config/services.php` (chỉ đọc qua `env('CHATBOT_*')`, tuyệt đối không hardcode khóa trong repo). Nếu chưa đặt `CHATBOT_API_KEY` trong `.env` local, chatbot tự chạy `mode=rule-based`. Ví dụ dùng Gemini local trong `backend/.env` (file gitignored):
    ```env
    CHATBOT_PROVIDER=gemini
    CHATBOT_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai
    CHATBOT_MODEL=gemini-3.5-flash-lite
    CHATBOT_TIMEOUT=12
    CHATBOT_API_KEY=<your-local-key>
    ```

## 1. Gửi tin nhắn chatbot

`POST /api/v1/chatbot/message`

### Request

```json
{
  "message": "Tư vấn vợt Yonex dưới 5 triệu",
  "history": [
    { "role": "user", "content": "Mình mới chơi cầu lông" },
    { "role": "assistant", "content": "Bạn nên chọn vợt cân bằng, nhẹ tay 4U." }
  ]
}
```

| Trường | Kiểu | Bắt buộc | Ràng buộc |
| --- | --- | --- | --- |
| `message` | string | Có (trừ khi có `attachments`) | Không rỗng sau khi trim khi không kèm tệp, tối đa 1000 ký tự |
| `history` | array | Không | Tối đa 10 lượt hội thoại gần nhất (`role`: `user` \| `assistant`, `content` ≤ 1000 ký tự) |
| `attachments[]` | file[] (`multipart/form-data`) | Không | Tối đa 3 tệp, mỗi tệp ≤ 10MB (`jpg/jpeg/png/webp/gif/mp4/webm/mov/pdf/txt/doc/docx`); ảnh ≤ 4MB gửi trực tiếp sang Gemini Vision, video/tài liệu chuyển metadata để AI xác nhận và hướng dẫn liên hệ hotline |

### Response 200

```json
{
  "data": {
    "reply": "Mình tìm thấy sản phẩm phù hợp trong dữ liệu cửa hàng:\n- Vợt Yonex Astrox 88D (Yonex): 3.500.000đ, còn 7 sản phẩm — /products/yonex-astrox-88d\n...",
    "mode": "rule-based",
    "products": [
      {
        "id": 1,
        "name": "Vợt Yonex Astrox 88D",
        "slug": "yonex-astrox-88d",
        "brand": "Yonex",
        "category": "Vợt cầu lông",
        "price": 3500000,
        "stock": 7,
        "url": "/products/yonex-astrox-88d",
        "specs": { "weight": "4U", "level": "intermediate" }
      }
    ],
    "orders": []
  }
}
```

- `mode`:
  - `ai`: đã gọi nhà cung cấp AI qua server và câu trả lời vượt qua bước kiểm tra grounding (không chứa giá/tồn/trạng thái bằng số hay chữ, mã đơn, link bịa đặt). Nếu câu hỏi có sản phẩm, backend luôn nối thêm khối “Thông tin sản phẩm từ dữ liệu cửa hàng” lấy trực tiếp từ DB.
  - `fallback`: đã cấu hình khóa AI nhưng provider lỗi/timeout/rỗng **hoặc** câu trả lời AI chứa giá/mã đơn/link/số lượng/trạng thái không khớp dữ liệu DB (kể cả viết chữ như “ba triệu”, “tồn 99 cái”, “còn hàng”) → trả lời bằng bộ quy tắc an toàn từ DB.
  - `rule-based`: chưa cấu hình khóa AI, hoặc câu hỏi tra cứu đơn hàng / hỏi giá / tồn kho / còn hàng (luôn bypass AI để trả dữ liệu DB tất định).
- `products`: tối đa 5 sản phẩm `status=active` **và còn tồn kho** (tổng `variants.inventory.quantity > 0`), khớp thương hiệu/danh mục/khoảng giá/trình độ, kèm giá, tồn kho thực và link `/products/{slug}`. Sản phẩm ẩn/ngừng bán/hết hàng không bao giờ được gợi ý.
- `orders`: chỉ đơn của chính user đang đăng nhập (nếu có token), tối đa 5 đơn. Khách vãng lai luôn nhận `[]`.

### Response 422 (validation)

```json
{
  "message": "Vui lòng nhập câu hỏi cho trợ lý. (and 1 more error)",
  "errors": {
    "message": ["Vui lòng nhập câu hỏi cho trợ lý."]
  }
}
```

### Response 429

Vượt 30 request/phút/IP.

## Hành vi nghiệp vụ

- **Tư vấn sản phẩm:** nhận diện thương hiệu, danh mục (vợt/giày/cầu/áo/quần/balo/phụ kiện), khoảng giá (`dưới 5 triệu`, `từ 500k đến 2tr`, ...), trình độ chơi (`người mới`, `dễ làm quen`, `trình độ cao`, `tấn công`...), lọc trực tiếp trên DB; **chỉ gợi ý sản phẩm còn hàng**; trả giá/tồn/link thật.
- **Tri thức chuyên biệt Shop Cầu Lông (`BadmintonKnowledgeBase`):** tự động nạp ngữ cảnh chuyên môn theo chủ đề câu hỏi cho AI (thông số vợt `3U/4U/5U`, `G5`, cân bằng, độ cứng thân, mức căng `kg/lbs`, chọn giày/cầu/cước, gợi ý sản phẩm liên quan thật trong `catalog_overview`, kinh nghiệm mở & vận hành shop cầu lông, và quy trình xử lý sự cố/thắc mắc khách hàng như đứt cước, nhận nhầm mẫu/size, bảo hành khung vợt, đau cổ tay, phân biệt hàng chính hãng). Vẫn có câu trả lời dự phòng hữu ích ở chế độ `rule-based`.
- **Không ngoài phạm vi dữ liệu:** nếu không tìm thấy sản phẩm khớp/còn hàng, trả lời chưa tìm thấy, đề nghị đổi bộ lọc và liên hệ shop; không tự bịa giá, tồn, khuyến mãi.
- **Thông tin/chính sách shop:** trả địa chỉ, hotline, email, giờ mở cửa, giao hàng, đổi trả/bảo hành, **hướng dẫn cách đặt hàng** theo cấu hình `shop.info` (mặc định đồng bộ với `GET /api/v1/shop-info`).
- **Tra cứu đơn:**
  - Mọi câu hỏi được nhận diện là tra cứu đơn **luôn bypass AI**, trả lời tất định từ DB (`mode=rule-based`).
  - Khách vãng lai hỏi đơn → yêu cầu đăng nhập, `orders: []`.
  - Khách hàng/Nhân viên/Admin hỏi đơn → chỉ truy vấn `orders.user_id = user hiện tại`; nhắc mã đơn của người khác sẽ nhận “không tìm thấy đơn hàng ... thuộc tài khoản của bạn”, không lộ trạng thái/tổng tiền/mã đơn khác.
  - Prompt gửi AI chỉ chứa dữ liệu JSON của sản phẩm thật + đơn của user hiện tại; system prompt yêu cầu chỉ trả lời theo dữ liệu và không tiết lộ đơn người khác.
- **Kiểm tra grounding câu trả lời AI:** nếu AI trả về mã đơn không thuộc user, link `/products/...` không có trong dữ liệu, giá/tồn/tổng tiền không khớp DB, hoặc khẳng định giá/tồn/trạng thái bằng chữ hoặc số lượng (như “ba triệu”, “tồn 99 cái”, “còn hàng”, “hết hàng”, “khuyến mãi”) thì toàn bộ câu trả lời bị loại và fallback sang rule-based; không bao giờ ghép dữ liệu bịa vào response. Với câu hỏi sản phẩm, phần tên/giá/tồn/link luôn do backend ghép trực tiếp từ DB.
- **Hỏi giá/tồn kho cụ thể:** các câu hỏi có từ khóa giá/tồn kho/còn hàng/hết hàng/khuyến mãi/mua được không... **luôn bypass AI** (`mode=rule-based`), trả giá và tồn thực từ DB.
- **Khóa AI & config cache:** module chỉ đọc `config('services.chatbot')`, không gọi `env()` lúc runtime; khi chưa cấu hình `services.chatbot` sẽ tự chạy rule-based, không phát sinh request ra ngoài.
- **Lỗi nhà cung cấp AI:** HTTP lỗi, timeout, kết nối lỗi hoặc response rỗng đều rơi về `fallback` rule-based; không trả chi tiết lỗi/khóa.
- **Câu ngoài phạm vi:** từ chối lịch sự kèm hotline/địa chỉ shop để liên hệ.
- **Logger/khóa:** khóa chỉ nằm trong header `Authorization` gửi tới provider phía server, không có trong response.

## Bộ quy tắc gợi ý (rule-based)

- Từ khóa sản phẩm: `vợt`, `giày`, `cầu`, `áo`, `quần`, `balo`, `túi`, `phụ kiện`, `grip`, `quấn cán`, `giá`, `tồn kho`, `tư vấn`, `gợi ý`, `mua`, `chọn`, tên hãng, đơn vị giá (`triệu`, `nghìn`, `k`, `tr`).
- Từ khóa đơn hàng: `đơn hàng`, `theo dõi đơn`, `trạng thái đơn`, `kiểm tra đơn`, `đơn của tôi`, `order`, hoặc mã `ORD-...`.
- Từ khóa thông tin shop: `địa chỉ`, `số điện thoại`, `hotline`, `giờ mở`, `ở đâu`, `liên hệ`, `thông tin shop`, `giao hàng`, `vận chuyển`, `ship`, `đổi trả`, `bảo hành`, `hoàn tiền`.
- Câu chào (`xin chào`, `hello`, ...) → giới thiệu trợ lý; câu ngoài phạm vi → hướng dẫn các chủ đề hỗ trợ.
