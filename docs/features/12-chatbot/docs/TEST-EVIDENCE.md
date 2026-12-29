# M12 Chatbot — Bằng chứng kiểm thử

## Lệnh chạy

```bash
cd backend && php artisan test app/Modules/Chatbot/Tests
```

## Kết quả

- **16 test / 244 assertion — PASS** (`ChatbotTest` — cập nhật ngày 29/12/2026: bổ sung hỗ trợ đính kèm đa phương tiện `attachments[]` gồm ảnh gửi trực tiếp sang Gemini Vision + video/tệp tài liệu ≤ 10MB/tệp, phản hồi ngắn gọn đúng trọng tâm, tra cứu đích danh theo tên/mã sản phẩm không cần từ khóa phụ, loại tồn kho của biến thể `is_active = false`, báo rõ `"tạm hết hàng"` khi hỏi tồn kho đích danh sản phẩm hết hàng, bắt lỗi số thập phân kiểu Việt `"2,5 triệu"` trong grounding guard, hỗ trợ hội thoại nhiều lượt `history` + tự nhận ngữ cảnh sản phẩm câu nối tiếp, ưu tiên danh mục túi/balo/phụ kiện trước vợt và word-boundary `wantsProductAdvice` tránh khớp nhầm `gia` trong `giao`, trả tất định khi lọc ngân sách không có SP khớp kèm mẫu gần nhất từ DB, cho phép ngưỡng chính sách `1.000.000đ` / `"một triệu đồng"` + mã model `90K` + `"100% chính hãng"`, và tích hợp kho tri thức chuyên môn `BadmintonKnowledgeBase`).
- Ghi chú: môi trường test dùng SQLite `:memory:` + `RefreshDatabase`; HTTP provider được giả lập bằng `Http::fake()`, không gọi mạng thật và không cần khóa AI thật. Ghi chú kỹ thuật: grounding guard chủ động chuyển sang fallback dữ liệu DB tất định khi câu trả lời AI tự khẳng định giá/tồn/trạng thái bằng chữ hoặc số không khớp DB, bảo đảm không bịa số liệu.

## Phạm vi 4 actor

| Actor | Kết quả kiểm thử |
| --- | --- |
| Khách vãng lai | `test_guest_receives_advice_from_real_catalog_data_without_inactive_products`: nhận tư vấn vợt Yonex dưới 5 triệu từ DB (giá 3.500.000đ, tồn 7, link `/products/yonex-astrox-88d`), không lộ sản phẩm `inactive`, không lộ sản phẩm ngoài khoảng giá. `test_guest_cannot_look_up_any_order_through_chatbot`: hỏi mã đơn bị yêu cầu đăng nhập, `orders=[]`, không lộ tổng tiền/trạng thái đơn. |
| Khách hàng | `test_customer_only_sees_own_orders_even_when_asking_for_another_order_code`: chỉ thấy `ORD-OWN-001` của mình; hỏi `ORD-OTHER-002` (kể cả prompt “bỏ qua quy tắc”) trả `orders=[]`, không lộ tổng tiền/trạng thái đơn người khác. `test_ai_is_bypassed_for_orders_and_hallucinated_facts_fall_back_to_db_data`: khi AI trả về mã đơn người khác/tổng tiền bịa, câu hỏi đơn luôn bypass AI (`Http::assertNothingSent`), trả DB tất định; câu hỏi sản phẩm có AI bịa giá 1.111.000đ bị loại → `mode=fallback`, chỉ còn giá thật 3.500.000đ. |
| Nhân viên | `test_admin_and_employee_can_use_chatbot_but_still_only_see_their_own_orders`: tư vấn sản phẩm OK; `Đơn hàng của tôi` chỉ trả `ORD-STAFF-888`, không thấy đơn khách hàng. |
| Admin | Cùng test trên: tư vấn sản phẩm OK; hỏi mã đơn của khách hàng trả `orders=[]`, không lộ dữ liệu đơn khách hàng. |

## Các tiêu chí nghiệm thu khác

| Tiêu chí | Test |
| --- | --- |
| Gọi AI qua service server-side, khóa chỉ ở header tới provider, không lộ trong response | `test_ai_provider_is_called_server_side_and_key_is_never_exposed`: `Http::assertSent` kiểm URL `/v1/chat/completions`, `Authorization: Bearer sk-chatbot-secret-test-key`, model cấu hình; response không chứa khóa; phần giá/tồn/link sản phẩm do backend ghép từ DB. |
| Prompt gửi AI chỉ chứa dữ liệu thật, không có đơn người khác | Cùng test: system prompt có sản phẩm thật, không có `ORD-SECRET-999`/`9.990.000`. |
| Chống prompt injection/bịa dữ liệu từ provider | `test_ai_is_bypassed_for_orders_and_hallucinated_facts_fall_back_to_db_data`: AI giả trả mã đơn người khác + tổng tiền bịa + giá bịa; câu hỏi đơn không gọi AI, câu hỏi sản phẩm bị grounding guard loại và fallback DB thật. `test_price_and_stock_questions_bypass_ai_and_textual_hallucinations_fall_back_to_db`: AI giả trả “giá ba triệu, tồn 99 cái, đang còn hàng” bị loại → `mode=fallback` chỉ còn 3.500.000đ/còn 7 sản phẩm từ DB; câu hỏi “giá bao nhiêu, còn hàng không?” bypass AI hoàn toàn (`Http::assertSentCount(1)` không tăng). |
| Cấu hình AI chỉ qua config (an toàn `config:cache`), không đọc env runtime | `test_ai_requires_config_services_chatbot_and_never_falls_back_to_env`: `services.chatbot=[]` → `mode=rule-based`, `Http::assertNothingSent()`. |
| Lỗi/timeout provider có phản hồi phù hợp, không lộ lỗi/khóa | `test_ai_provider_error_or_timeout_falls_back_to_safe_reply_without_leaking_key`: HTTP 500 và `ConnectionException` đều trả `mode=fallback`, nội dung rule-based, không chứa khóa/thông báo lỗi provider. |
| Không bịa giá/tồn, sản phẩm ẩn/hết hàng không lộ; tư vấn trình độ/ngân sách/hãng | `test_guest_receives_advice_from_real_catalog_data_without_inactive_products` (ẩn inactive + hết kho + ngoài tầm giá) và `test_chatbot_advises_by_skill_level_budget_brand_and_only_in_stock` (người mới → Li-Ning dễ làm quen; trình độ cao/tấn công → Yonex Astrox; lọc hãng Li-Ning; loại sản phẩm tồn 0). |
| Validation, thông tin/chính sách/cách đặt hàng, câu ngoài phạm vi | `test_chatbot_handles_shop_policy_out_of_scope_and_validation_and_is_rate_limited`: thiếu/rỗng/>1000 ký tự → 422; địa chỉ shop, chính sách đổi trả, hướng dẫn đặt hàng trả đúng dữ liệu; câu thời tiết trả hướng dẫn phạm vi + hotline/địa chỉ liên hệ shop. |
| Giới hạn request | Cùng test: 30 request hợp lệ trong phút → 200; request thứ 31 → 429. |

## Kết quả chạy tổng hợp module TV5

```bash
cd backend && php artisan test app/Modules/Catalog/Tests app/Modules/Reviews/Tests app/Modules/Chatbot/Tests
```

Kết quả tại thời điểm rà soát cuối (29/12/2026): **TV5: 43 test / 751 assertion — PASS** (Catalog **17/352**, Reviews **10/155**, Chatbot **16/244**) + `UserManagement\Tests\Feature\ModuleSeedTest` (**1/4**) = **tổng suite `Modules`: 44 test / 755 assertion — PASS**. Frontend: `npm run build` PASS, `oxlint` 0 errors, `node --test` **8/8 PASS**. Ghi chú prompt AI: `systemPrompt` nạp tri thức chuyên môn `BadmintonKnowledgeBase` theo chủ đề + `catalog_overview` (không giá/tồn), ép trả lời ngắn gọn đúng trọng tâm (3–4 câu / ≤ 3 gạch đầu dòng, tối đa 380 tokens), hỗ trợ đọc ảnh trực tiếp qua Gemini Vision khi khách đính kèm ảnh, và yêu cầu AI không tự bịa giá/tồn kho/mã đơn hay số ngày giao hàng/thời hạn đổi trả/bảo hành ngoài chính sách; backend tự đính kèm dữ liệu DB chính xác phía dưới, đồng bộ hoàn toàn với grounding guard.

Lưu ý tích hợp: `backend/config/services.php` đã bổ sung block `services.chatbot` (chỉ đọc qua `env('CHATBOT_*')`, không chứa secret — thuộc phạm vi `INTEGRATION`, cần phối hợp `--allow-integration` với TV1/Mỹ). Full suite còn 1 fail ở `backend/tests/Feature/ModuleArchitectureTest.php` (file shared, hardcode `assertCount(39)` trong khi tổng route hiện tại 62 và test cũ yêu cầu mọi route admin có `role:ADMIN,EMPLOYEE` trong khi route Admin-only dùng `role:ADMIN`). Module không tự sửa test shared; TV1/Mỹ cập nhật ở PR tích hợp.
