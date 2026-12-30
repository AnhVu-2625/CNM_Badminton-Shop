# M04 — Đối chiếu bộ test case giỏ hàng (CART-001 → CART-158, FLOW-01 → FLOW-12)

Bộ test case tham khảo được đối chiếu với thiết kế M04 ngày 22/12/2026. Mỗi case ghi cách shop xử lý và bằng chứng.

## Ký hiệu

| Ký hiệu | Nghĩa |
|---|---|
| **B1** | `backend/app/Modules/CartCheckout/Tests/Feature/CartCheckoutTest.php` (test có sẵn) |
| **B2** | `backend/app/Modules/CartCheckout/Tests/Feature/CartTestCasesTest.php` (thêm cho bộ case này, tên test ghi mã CART) |
| **FE** | `frontend/src/modules/cart-checkout/tests/cartLogic.test.mjs` |
| **TD** | Đã kiểm tra trên trình duyệt với API thật ngày 21/12 ([TEST-EVIDENCE.md](TEST-EVIDENCE.md)) |
| **GL** | Đã thử trên trình duyệt với giỏ hàng giả lập ngày 29/12 |
| **Code** | Đã đọc code, chưa có test tự động hoặc chưa chạy lại trên trình duyệt |
| **Không áp dụng** | Thiết kế của shop khác giả định của case, lý do ghi kèm |
| **Thiếu** | Chưa đáp ứng, ghi module chịu trách nhiệm |

Kết quả chạy: `php artisan test app/Modules` trên SQLite 96 test, 905 assertion đạt (B1 33 test, B2 14 test); FE 9 test đạt.

## Khác biệt thiết kế cần biết trước

1. **Chọn từng sản phẩm để thanh toán** (có từ 29/12/2026). Mặc định chọn tất cả. Món hết hàng hoặc ngừng bán không chọn được và không chặn các món khác.
2. **Xóa có hộp thoại xác nhận** (có từ 29/12/2026), vẫn giữ nút Hoàn tác sau khi xóa.
3. **Mỗi đơn dùng một mã.** Mã của M08 chỉ có loại `percent` và `fixed`, không có giảm tối đa, miễn phí vận chuyển hay mã theo sản phẩm (CART-092, 093, 095, 097).
4. **Phí vận chuyển 30.000₫, miễn phí khi tạm tính từ 1.000.000₫** (tính trước giảm giá). Ví dụ trong bộ case (tạm tính 1.150.000₫, giảm 10%, cộng 30.000₫ = 1.065.000₫) trên shop sẽ là 1.150.000 − 115.000 + 0 = **1.035.000₫**.
5. **Thêm vào giỏ không giữ hàng.** Tồn chỉ trừ khi đặt hàng, ai đặt trước được trước.
6. **Thêm vào giỏ chỉ có ở trang chi tiết sản phẩm** (`catalog/pages/ProductDetail.tsx`, thuộc M02). Danh sách sản phẩm không có nút thêm.

## 1. Thêm sản phẩm vào giỏ

| ID | Shop xử lý | Bằng chứng |
|---|---|---|
| CART-001 | Thêm thành công, 201 | B1 `guest_can_add_change_remove_and_clear_a_cart` |
| CART-002 | Không áp dụng: danh sách sản phẩm không có nút thêm | — |
| CART-003 | Gửi đúng `variant_id` đang chọn | TD; code M02 |
| CART-004 | Cộng dồn vào dòng cũ | B2 `same_variant_adds_up_…` |
| CART-005 | Mỗi phiên bản một dòng | B2 `same_variant_adds_up_…` |
| CART-006 | Áo M/Xanh và L/Đỏ là 2 dòng | B2 `same_variant_adds_up_…` |
| CART-007 | Giày size 40 và 41 là 2 dòng | B2 `same_variant_adds_up_…` |
| CART-008 | Thêm 2 hiện số lượng 2 | B2, B1 |
| CART-009 | API trả 422 `INSUFFICIENT_STOCK` "…đã hết hàng", không ghi dòng | B2 `out_of_stock_item_cannot_be_added_…`. **Thiếu (M02):** trang chi tiết không bắt lỗi nên khách không thấy thông báo |
| CART-010 | API chặn, báo "Chỉ còn N sản phẩm, giỏ của bạn đã có M" | B1 `quantities_beyond_stock_…`, B2. Giao diện: như CART-009 |
| CART-011 | Trang chi tiết luôn chọn sẵn phiên bản đầu tiên, không có trạng thái "chưa chọn" | Code M02 |
| CART-012 | 422 `VARIANT_UNAVAILABLE` cho sản phẩm/phiên bản ngừng bán hoặc đã xóa | B1 `items_no_longer_on_sale_…` (4 trường hợp) |
| CART-013 | Mỗi lần bấm là một lần thêm hợp lệ, có giới hạn tồn và 99. **Thiếu (M02):** nút không khóa khi đang gửi | Code |
| CART-014 | Giỏ tạm theo `X-Cart-Token`, gộp khi đăng nhập | B1, TD |
| CART-015 | **Thiếu (M02):** trang chi tiết không bắt lỗi mạng. Server không ghi gì khi request không tới | Code |

## 2. Xem giỏ hàng

| ID | Shop xử lý | Bằng chứng |
|---|---|---|
| CART-016 | Hiện đủ dòng | B1, TD |
| CART-017 | "Giỏ hàng chưa có gì" + nút Xem sản phẩm | Code `CartPage.tsx` |
| CART-018 | Tên, ảnh minh họa, giá, số lượng | TD; ảnh `cart.jpg` |
| CART-019 | Tên phiên bản và màu; API trả `size`, `color` | B2, TD |
| CART-020 | Biểu tượng giỏ hiện tổng số lượng (không phải số dòng) | Code `ModernShell.tsx` |
| CART-021 | Tên sản phẩm là link tới `/products/{slug}`; sản phẩm ngừng bán không có link | Code `CartLine.tsx` |
| CART-022 | Giỏ lưu trên server, tải lại không mất | B2 (đọc lại qua `GET /cart`); code |
| CART-023 | Như CART-022 | Code |
| CART-024 | Dòng báo đỏ "Sản phẩm đã hết hàng", không tính tiền | B2 `stock_changes_while_in_the_cart_…` |
| CART-025 | Hiện giá mới, gạch giá cũ, ghi "Giá đã tăng/giảm" | B1 `price_change_is_shown_…` |

## 3. Cập nhật số lượng

| ID | Shop xử lý | Bằng chứng |
|---|---|---|
| CART-026 | +1, thành tiền cập nhật | B2 `totals_follow_every_change`, TD |
| CART-027 | −1 | B2, TD |
| CART-028 | Nhập số hợp lệ, lưu khi rời ô hoặc Enter | TD |
| CART-029 | Ô nhập: 0 thành 1. API: 0 bị 422 | FE, B1 |
| CART-030 | Không nhận số âm | FE, B1 |
| CART-031 | Không nhận số thập phân | FE, B1 |
| CART-032 | Không nhận chữ | FE, B1 |
| CART-033 | Không nhận ký tự đặc biệt | FE |
| CART-034 | Để trống: trả lại số cũ | FE; code `CartLine.tsx` |
| CART-035 | 1 được | B2 `quantity_can_reach_stock_…` |
| CART-036 | Bằng tồn (40) được | B2 |
| CART-037 | Tồn − 1 (39) được | B2 |
| CART-038 | Tồn + 1 (41) bị 422, giữ 40 | B2 |
| CART-039 | Tối đa 99 mỗi dòng, kể cả khi tồn nhiều hơn; số rất lớn bị 422 | B2 `a_line_holds_at_most_99_…` |
| CART-040 | Nút − bị khóa ở 1; muốn bỏ thì dùng nút xóa | Code `CartLine.tsx` |
| CART-041 | Nút + bị khóa ở `max_quantity`; API cũng chặn | B2, code |
| CART-042 | Chỉ đổi dòng được sửa | B2 `totals_follow_every_change` |
| CART-043 | Gom các lần bấm trong 350 ms, phản hồi cũ không ghi đè mới; rời trang vẫn lưu | TD (lỗi đã sửa ngày 21/12) |
| CART-044 | Báo lỗi ở dòng và tải lại giỏ từ server | Code `CartPage.tsx` |

## 4. Xóa sản phẩm

| ID | Shop xử lý | Bằng chứng |
|---|---|---|
| CART-045 | Xóa đúng dòng | B1, TD |
| CART-046 | Các dòng khác giữ nguyên | B2 `same_variant_adds_up_…` |
| CART-047 | Bấm xóa hiện hộp thoại, xác nhận mới xóa | GL |
| CART-048 | "Giữ lại" hoặc phím Esc: giỏ không đổi | GL |
| CART-049 | Hiện giỏ trống | Code `CartPage.tsx` |
| CART-050 | "Xóa đã chọn", hỏi trước khi xóa | GL |
| CART-051 | "Xóa tất cả" | B1, TD |
| CART-052 | Mã nhập ở bước đặt hàng, được tính lại mỗi lần xem | B2 `coupon_is_rechecked_…` |
| CART-053 | Xóa M không đụng L | B2 |
| CART-054 | Xóa khỏi database, tải lại không hiện | B2 (`assertDatabaseMissing`), TD |
| CART-055 | Báo lỗi, giỏ hiện theo server | Code `CartPage.tsx` |

## 5. Chọn sản phẩm để thanh toán

CART-056 → CART-066: mỗi dòng có ô chọn, có "Chọn tất cả", tổng tiền chỉ tính món đang chọn. Bằng chứng: B2 `a_customer_can_order_part_of_the_cart_…`, FE `only the selected lines are priced`, GL. Món hết hàng/ngừng bán (CART-063, 064) không chọn được.

## 6. Tính tiền

| ID | Shop xử lý | Bằng chứng |
|---|---|---|
| CART-067 | `line_total = unit_price × quantity` | B2 `totals_follow_every_change` |
| CART-068 | Tạm tính = tổng các dòng | B2 |
| CART-069 | Giá bán là `price` của phiên bản; `compare_at_price` chỉ để hiển thị | Code `CartService::describe` |
| CART-070 | Tăng số lượng, tổng tăng | B2 |
| CART-071 | Giảm số lượng, tổng giảm | B2 |
| CART-072 | Xóa dòng, tổng giảm đúng | B2 |
| CART-073 | Chỉ tính món đang chọn. Dòng hết hàng/ngừng bán không được tính | B1, B2 |
| CART-074 | Giỏ trống: 0, không phí vận chuyển | B2, FE |
| CART-075 | Luôn tính theo giá hiện tại, khách phải xác nhận giá mới | B1 `price_change_is_shown_…` |
| CART-076 | Giá do M02/M08 quản lý; mã hết hạn không giảm | B1 `unusable_coupon_…` (expired) |
| CART-077 | Làm tròn đến đồng: giá 333.333,40 → 333.333; 10% → 33.333 | B2 `amounts_are_rounded_to_whole_dong` |
| CART-078 | 30.000₫ dưới 1.000.000₫, miễn phí từ 1.000.000₫ | B2, B1, FE |
| CART-079 | Trừ đúng số giảm | B1 `coupon_is_previewed_…` |
| CART-080 | Đúng sau chuỗi tăng, giảm, xóa, xóa hết | B2 `totals_follow_every_change` |

## 7. Mã giảm giá

| ID | Shop xử lý | Bằng chứng |
|---|---|---|
| CART-081 | Áp dụng thành công | B1 |
| CART-082 | "Mã giảm giá không tồn tại." | B1 `unusable_coupon_…` |
| CART-083 | "…đã hết hạn." | B1 |
| CART-084 | "…chưa đến ngày áp dụng." | B1 |
| CART-085 | "…đã hết lượt sử dụng." | B1 |
| CART-086 | "Mã áp dụng cho đơn từ …₫." | B1, B2 |
| CART-087 | Bằng mức tối thiểu: được | B2 `coupon_minimum_is_inclusive` |
| CART-088 | Lớn hơn: được | B2 |
| CART-089 | Thiếu 1₫: bị từ chối | B2 |
| CART-090 | Phần trăm | B1, B2 |
| CART-091 | Số tiền cố định | B2 `fixed_amount_coupon_…` |
| CART-092 | Không áp dụng: M08 chưa có giảm tối đa | — |
| CART-093 | Không áp dụng: không có mã miễn phí vận chuyển | — |
| CART-094 | Mã khách mới bị từ chối với tài khoản đã có đơn; mỗi tài khoản dùng một lần | B1 `new_customer_coupon_…`, `each_account_uses_…` |
| CART-095 | Không áp dụng: mã không gắn sản phẩm | — |
| CART-096 | Một đơn một mã; dùng lại sau khi đã đặt bị từ chối | B1 `each_account_uses_…` |
| CART-097 | Không áp dụng: mỗi đơn chỉ một mã | — |
| CART-098 | "Bỏ mã" trả về tổng chưa giảm | Code `CouponBox.tsx` |
| CART-099 | Nhập mã khác thì tính lại | Code `Checkout.tsx` |
| CART-100 | Giỏ giảm dưới mức tối thiểu: mã báo không hợp lệ, đặt hàng bị 422 | B2 `coupon_is_rechecked_…` |
| CART-101 | Như CART-100 khi xóa dòng | B2 |
| CART-102 | Bỏ khoảng trắng đầu cuối | B2 `coupon_input_is_trimmed_…`, B1 |
| CART-103 | Không phân biệt hoa thường | B2, B1 |
| CART-104 | Nút Áp dụng bị khóa khi ô trống; API bỏ qua mã rỗng | B2; code `CouponBox.tsx` |
| CART-105 | Giảm tối đa bằng tạm tính, tổng không âm | B2 `fixed_amount_coupon_…`, FE |
| CART-106 | Giỏ trống: mã không hợp lệ, đặt hàng `CART_EMPTY` | B2 |

## 8. Tồn kho

| ID | Shop xử lý | Bằng chứng |
|---|---|---|
| CART-107 | Đủ tồn thì đặt được | B1 |
| CART-108 | Hết hàng sau khi thêm: báo đỏ, đặt hàng 409 | B2 `stock_changes_while_in_the_cart_…` |
| CART-109 | Thiếu hàng: báo "Chỉ còn N", có nút "Giảm còn N" | B2, B1 `merge_beyond_stock_…` |
| CART-110 | Nhập thêm hàng thì đặt lại được | B2 |
| CART-111 | Khóa dòng tồn: một người được, người kia 409 | B1 `the_last_item_goes_to_whoever_orders_first`; TD 12 khách / 5 món |
| CART-112 | Tồn tính theo từng phiên bản | B2 |
| CART-113 | Sản phẩm/phiên bản tạm ẩn: báo "ngừng bán", chặn đặt | B1 `items_no_longer_on_sale_…` |
| CART-114 | Xóa mềm: hiện "ngừng bán", không lỗi. Xóa cứng: dòng giỏ tự xóa theo khóa ngoại | B1; migration `cart_items.variant_id … cascadeOnDelete` |

## 9. Lưu và đồng bộ giỏ

| ID | Shop xử lý | Bằng chứng |
|---|---|---|
| CART-115 | Giỏ tài khoản lưu trên server, đăng nhập lại vẫn còn | B2 `the_account_cart_survives_logout_…` |
| CART-116 | Giỏ tạm giữ theo `cart_token` trong localStorage; giỏ tài khoản luôn còn | Code; B2 cho giỏ tài khoản |
| CART-117 | Đăng nhập máy khác thấy cùng giỏ | B2 |
| CART-118 | Tài khoản B không thấy giỏ A | B2, B1 |
| CART-119 | Gộp giỏ tạm vào tài khoản đúng một lần | B1 `guest_cart_moves_into_the_account_exactly_once` |
| CART-120 | Trùng phiên bản thì cộng dồn; vượt tồn thì báo, không tự cắt | B1 `merge_beyond_stock_…` |
| CART-121 | Mỗi tab đọc giỏ từ server khi mở trang | Code |
| CART-122 | Token hết hạn/thu hồi: đặt hàng 401, xem giỏ chỉ ra giỏ khách rỗng | B2 `a_missing_forged_or_revoked_token_…` |

## 10. Chuyển sang đặt hàng

| ID | Shop xử lý | Bằng chứng |
|---|---|---|
| CART-123 | Nút Đặt hàng mở `/checkout`; khách vãng lai qua đăng nhập trước | TD, B1 |
| CART-124 | Giỏ trống không có nút; API `CART_EMPTY` | B1, B2 |
| CART-125 | Chỉ món đang chọn sang trang đặt hàng | B2 `a_customer_can_order_part_of_the_cart_…`; GL |
| CART-126 | Chưa chọn món nào thì nút đặt hàng bị khóa | Code `CartPage.tsx` |
| CART-127 | Nút bị khóa khi có dòng báo đỏ; API 409 `CART_CHANGED` | B2, B1 |
| CART-128 | Như CART-127 | B2, B1 |
| CART-129 | Mã được kiểm lại khi đặt; hết hạn thì 422 và trang tải lại số mới | B1 `unusable_coupon_…`; code `Checkout.tsx` |
| CART-130 | Hàng lấy từ giỏ server, bỏ qua hàng/giá gửi từ trình duyệt | B1 `prices_and_items_sent_by_the_browser_are_ignored` |
| CART-131 | Quay lại giỏ thấy nguyên | Code (trang đặt hàng không sửa giỏ) |
| CART-132 | Đặt xong giỏ trống | B1, B2 |
| CART-133 | Đặt lỗi giỏ giữ nguyên | B1 `stock_sold_to_someone_else_…`, B2 |
| CART-134 | Rời trang đặt hàng không đổi giỏ | Code |
| CART-135 | Nút khóa khi gửi; `Idempotency-Key` trả lại đúng đơn cũ | B1 `repeating_the_same_checkout_…`; TD 8 request cùng lúc ra 1 đơn |

## 11. Phân quyền và bảo mật

| ID | Shop xử lý | Bằng chứng |
|---|---|---|
| CART-136 | Không có endpoint đọc giỏ theo id; A chỉ thấy giỏ của A | B2 `a_customer_cannot_see_or_change_…`, B1 (khách vãng lai) |
| CART-137 | 404 `ITEM_NOT_FOUND` | B2, B1 |
| CART-138 | Không xóa được dòng của B | B2, B1 |
| CART-139 | Giá gửi lên bị bỏ qua | B1 |
| CART-140 | Tổng gửi lên bị bỏ qua; `expected_total` chỉ để so sánh | B1 |
| CART-141 | Giảm giá gửi lên bị bỏ qua | B1 |
| CART-142 | 422 `VARIANT_UNAVAILABLE` | B1 |
| CART-143 | Không áp dụng: API chỉ nhận `variant_id`, sản phẩm suy ra từ phiên bản | — |
| CART-144 | 422 | B1 |
| CART-145 | Giỏ là public cho khách vãng lai; đặt hàng không token 401 | B1, B2 |
| CART-146 | Token sai hoặc đã thu hồi: 401 | B2 |
| CART-147 | Chuỗi SQL trong mã chỉ là mã không tồn tại; bảng mã nguyên vẹn | B2 `coupon_input_is_…_never_run_as_code` |
| CART-148 | Thông báo lỗi không lặp lại nội dung khách nhập; React tự escape | B2 |

## 12. Database

| ID | Shop xử lý | Bằng chứng |
|---|---|---|
| CART-149 | Ghi `carts`, `cart_items` | B2 (`assertDatabaseHas`) |
| CART-150 | Cập nhật `quantity` | B2 `quantity_can_reach_stock_…` |
| CART-151 | Xóa hẳn dòng | B2 |
| CART-152 | Ràng buộc duy nhất `(cart_id, variant_id)` | B2; migration |
| CART-153 | `carts.user_id` duy nhất | B2; migration `enforce_one_cart_per_user` |
| CART-154 | `cart_items` lưu `variant_id`, sản phẩm lấy qua phiên bản | B2 |
| CART-155 | Thêm lỗi không ghi dòng | B2 `out_of_stock_item_…` |
| CART-156 | Sửa lỗi giữ số cũ | B2 `quantity_can_reach_stock_…` |
| CART-157 | Đặt xong xóa dòng giỏ, trừ tồn, ghi `stock_transactions` | B1 `checkout_creates_the_order_…`, B2 |
| CART-158 | Khóa giỏ khi thêm; 8 request thêm đầu tiên cùng lúc ra 1 giỏ đủ 8 | TD (PostgreSQL) |

## Luồng end-to-end

| Flow | Bằng chứng |
|---|---|
| FLOW-01 Chọn → thêm → đặt hàng | B1, TD |
| FLOW-02 Thêm nhiều → đổi số lượng → xóa → đặt | B2 `totals_follow_every_change`, TD |
| FLOW-03 Thêm → mã → đặt | B1 `coupon_is_previewed_applied_…` |
| FLOW-04 Mã → giảm hàng → hết đủ điều kiện | B2 `coupon_is_rechecked_…` |
| FLOW-05 Admin đổi giá → khách đặt | B1 `price_change_is_shown_…` |
| FLOW-06 Admin đổi tồn → khách đặt | B2 `stock_changes_while_in_the_cart_…` |
| FLOW-07 Đăng xuất → đăng nhập → giỏ | B2 `the_account_cart_survives_logout_…` |
| FLOW-08 Chọn một phần rồi đặt | B2 `a_customer_can_order_part_of_the_cart_…`; GL |
| FLOW-09 Thanh toán thất bại | COD/chuyển khoản: đặt lỗi giữ giỏ (B1, B2); chuyển khoản quá 24 giờ tự hủy, hoàn tồn (TD). Stripe chờ M05 |
| FLOW-10 Hai khách, tồn giới hạn | B1 `the_last_item_goes_to_whoever_orders_first`; TD |
| FLOW-11 Admin tắt mã → khách dùng | B1 `unusable_coupon_…` (paused) |
| FLOW-12 Admin tắt sản phẩm → giỏ → đặt | B1 `items_no_longer_on_sale_…` |

## Việc còn lại

| Việc | Module |
|---|---|
| Trang chi tiết sản phẩm cần bắt lỗi khi thêm vào giỏ (hết hàng, vượt tồn, mất mạng) và khóa nút khi đang gửi (CART-009, 010, 013, 015) | M02 |
| Giảm tối đa, mã miễn phí vận chuyển, mã theo sản phẩm (CART-092, 093, 095) | M08 |

## Bộ case Excel 187 case (12/2026)

File `BadmintonShop_TestCases_Customer_Admin` dùng lại mã CART-001 → 034 với nội dung khác bộ ở trên. Bảng này chỉ ghi phần đã làm thêm và phần chưa đáp ứng tìm thấy khi đối chiếu, không phải kết quả chạy từng case.

| Case | Nội dung | Trạng thái |
|---|---|---|
| CART-014, 015, FLOW-CART-03 | Hỏi xác nhận khi xóa một, nhiều hoặc tất cả sản phẩm | Đã làm |
| CART-016, 017, 018, PROP-01 | Chọn từng món, chọn tất cả, xóa món đã chọn, đặt một phần giỏ | Đã làm |
| CART-021, 022 | Chọn phân loại của sản phẩm gợi ý ngay trong giỏ, chưa chọn thì báo | Đã làm |
| CART-029, E2E-008 | Món hết hàng không chặn các món còn lại | Đã làm |
| CHK-017 | Ghi chú tối đa 500 ký tự, có đếm | Đã làm |
| ORDC-006, 012, 013 | Số đơn ở mỗi tab; tìm theo mã đơn, tên sản phẩm trên mọi trang | Đã làm |
| CHK-004, 019 | Hỏa tốc 2 giờ, nhận tại shop | Hiện nhưng chưa hỗ trợ |
| CHK-020 | Phí giao theo khu vực | Chưa có, phí cố định 30.000₫ |
| CHK-023 → 025, E2E-004, 005 | Thanh toán thẻ | Chờ M05 |
| ORDC-031, PROP-14 | Yêu cầu trả hàng | Chưa có, cần chốt chính sách |
| PROP-07 | Ngày giao dự kiến | Chưa có dữ liệu vận chuyển |
| RPT-020 | Hoàn tiền một phần | Chưa có |
| PROP-19, PROP-20 | Lưu bộ lọc, gửi báo cáo định kỳ | Chưa có |

## Thử tranh chấp thật trên PostgreSQL (29/12/2026)

Nhiều tiến trình PHP chạy cùng lúc trên một database tạm, đã xóa sau khi thử.

| Tình huống | Kết quả |
|---|---|
| Còn 1 sản phẩm, 6 tài khoản cùng đặt (3 lượt) | 1 đơn, 5 người nhận `CART_CHANGED`, tồn = 0 |
| Còn 1 sản phẩm, online và tại quầy cùng bán (2 lượt) | 1 đơn, tồn = 0 |
| Một khách bấm đặt 4 lần cùng lúc | 1 đơn |
| Một khách đặt từ 3 tab | 1 đơn, 2 tab nhận `CART_EMPTY` |
| Mã còn 1 lượt, 6 tài khoản cùng dùng | 1 đơn dùng được, 5 người nhận `COUPON_INVALID` |
| 6 giỏ có chung 2 sản phẩm | 6 đơn, không khóa chéo |
| Khách hủy đúng lúc Admin xác nhận (2 lượt) | Hủy trước thì xác nhận bị từ chối, xác nhận trước thì thành yêu cầu hủy |
| 3 người cùng hủy một đơn | Trả kho 1 lần |
| Bán và nhập kho cùng lúc | Tồn cuối đúng |
| 3 lần duyệt cùng một yêu cầu sản phẩm | Tạo 1 sản phẩm |
