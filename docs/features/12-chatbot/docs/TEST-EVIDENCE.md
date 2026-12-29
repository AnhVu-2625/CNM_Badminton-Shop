# M12 Chatbot — Bằng chứng kiểm thử

## Lệnh chạy

```bash
cd backend && php artisan test app/Modules/Chatbot/Tests
```

## Kết quả

- **11 test / 169 assertion — PASS** (`ChatbotTest`).
- Ghi chú: môi trường test dùng SQLite `:memory:` + `RefreshDatabase`; HTTP provider được giả lập bằng `Http::fake()`, không gọi mạng thật và không cần khóa AI thật.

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

Kết quả tại thời điểm bàn giao: **30 test / 549 assertion — PASS** (Catalog 12/270, Reviews 7/110, Chatbot 11/169).

Lưu ý tích hợp: full suite còn 1 fail ở `backend/tests/Feature/ModuleArchitectureTest.php` (file shared, hardcode `assertCount(39)` trong khi tổng route hiện tại 62 và test cũ yêu cầu mọi route admin có `role:ADMIN,EMPLOYEE` trong khi route Admin-only dùng `role:ADMIN`). Module không tự sửa file shared; TV1/Mỹ cập nhật ở PR tích hợp.
