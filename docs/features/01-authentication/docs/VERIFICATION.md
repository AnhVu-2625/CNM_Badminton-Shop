# TV1 — Kết quả kiểm thử và xem thử

Ngày: 20/12/2026. Phạm vi: M01, M10, M11 của Mỹ. Chưa push/redeploy bản này.

## Cập nhật 28/12/2026

- Người dùng xác nhận đã đăng nhập Google thật thành công. Facebook chưa qua xác minh tài khoản Meta nên chưa có cấu hình ứng dụng để nghiệm thu.
- Đã sửa lỗi MAIL_URL rỗng làm Laravel báo Unsupported mail transport dù Gmail đăng nhập được. EmailService bỏ qua URL rỗng để dùng host/port; có regression test dựng SMTP transport thật, không gửi mạng.
- Preview local đã render OTP và xác thực SMTP Gmail thành công. Đã gửi một email kiểm tra tới địa chỉ do người dùng chỉ định: email_deliveries id 8, status sent, attempts 1, error_code null. Đây là Gmail SMTP chấp nhận thư. Sau đó gửi OTP đăng ký thật qua POST /auth/register: bản ghi id 9, status sent, attempts 1, error_code null; payload đã xóa, chưa tạo User/token. Người dùng đã xác nhận nhận được email OTP ngày 28/12/2026. Việc nhập mã để tạo tài khoản được kiểm tra tự động; khách tiếp tục kiểm tra thủ công bằng form đăng ký và thông tin của mình.
- Đăng ký/gửi lại trả thêm data.delivery_status sau commit; UI phân biệt chờ gửi, đã gửi và lỗi gửi, không báo đã gửi thành công khi SMTP lỗi.
- Chạy lại PostgreSQL test riêng: 41 tests / 372 assertions; frontend 9 tests; production build PASS. Các ảnh UI bên dưới là bằng chứng đợt 20/12.
- Gmail hiện cấu hình trong container preview local. Không copy khóa ra tài liệu/source và không thay cấu hình Render.

## Kết quả

| Kiểm tra | Kết quả |
|---|---|
| Backend PHPUnit trên PostgreSQL 17 | **41 tests, 372 assertions — PASS** |
| Frontend OAuth state + stored session + validation (Node) | **14 tests — PASS** |
| TypeScript + Vite production build | **PASS** |
| Browser Chrome headless, API thật, desktop 1440×1000 | **PASS** |
| Browser 390×844: hồ sơ/người dùng, không tràn ngang toàn trang | **PASS** |
| Ownership | Chỉ code/tài liệu 3 module TV1 và đoạn tiến độ TV1 trong TODO |
| Cấu trúc 14 module và `git diff --check` | **PASS** |
| Oxlint các trang/service TV1 | 0 errors; 3 cảnh báo set-state-in-effect ở luồng tải dữ liệu/callback |
| Google/Facebook thực; SMTP Mailtrap thực | **Chưa nghiệm thu; Google/Sandbox đã điền cấu hình, Facebook chờ Meta** |

Browser kiểm tra đăng nhập khách/Admin, lưu hồ sơ, tạo địa chỉ, tạo/tìm/khóa user và nhật ký email; nhân viên chỉ tra cứu, không có nút tạo user; quên mật khẩu đến bước nhập OTP. Nhật ký kiểm tra chạy với SMTP chưa cấu hình nên pending là kết quả dự kiến; không có email thật được gửi. Backend dùng Mail/Queue/Socialite fake cho các nhánh nhà cung cấp ngoài.

Các bài test backend nằm trong `Authentication/Tests/Feature`, `UserManagement/Tests/Feature`, `Email/Tests/Feature`; base test chỉ thuộc Authentication. Các ca quan trọng gồm quyền actor, token bị thu hồi, Admin cuối cùng, OTP sai/hết hạn/dùng lại/gửi lại, OAuth sai state/không tự liên kết Admin, exchange một lần, commit/rollback email, dedupe/retry và hủy OTP hết hạn.

## Chạy lại

Từ frontend, Node có hỗ trợ chạy TypeScript trực tiếp (môi trường kiểm thử Node 25):

```shell
node --test src/modules/authentication/tests/*.test.mjs
npm run build
```

Từ root, tạo database PostgreSQL **riêng cho kiểm thử** nếu chưa có (đổi owner theo user DB của nhóm nếu cần):

```shell
docker compose exec postgres psql -U postgres -d postgres -c "CREATE DATABASE badminton_tv1_test OWNER badminton;"
docker compose --profile tools run --rm -e APP_ENV=testing -e DB_CONNECTION=pgsql -e DB_DATABASE=badminton_tv1_test -e DB_URL= php php vendor/bin/phpunit app/Modules/Authentication/Tests/Feature app/Modules/UserManagement/Tests/Feature app/Modules/Email/Tests/Feature
```

RefreshDatabase/DatabaseMigrations xóa và tạo schema kiểm thử. Chỉ chạy với database test rỗng, không đặt DB_DATABASE=badminton_shop và không dùng DB_URL Neon thật. Compose/phpunit đã cung cấp key testing và session/cache giả lập. Nếu bind mount Windows quá chậm, có thể copy source/dependency vào filesystem Linux rồi chạy cùng lệnh; kết quả ở trên dùng cách đó.

Kiểm tra phạm vi từ root:

```shell
python scripts/check-module-ownership.py --member TV1 --worktree --allow-integration
python scripts/check-module-structure.py
git diff --check
```

`--allow-integration` chỉ để cập nhật TODO.md; các đoạn TV2–TV5 và việc chung giữ nguyên. Không sửa shared/, app routes, dependency/lockfile hay module người khác.

## Bản xem thử riêng trên máy hiện tại

- Frontend: [http://localhost:5175/login](http://localhost:5175/login)
- Hồ sơ: [http://localhost:5175/account](http://localhost:5175/account)
- Người dùng: [http://localhost:5175/admin/users](http://localhost:5175/admin/users)
- Email: [http://localhost:5175/admin/emails](http://localhost:5175/admin/emails)
- Nhân viên: [http://localhost:5175/employee/customers](http://localhost:5175/employee/customers)

Dùng tài khoản seed local `admin`, `staff`, `customer`; mật khẩu demo có sẵn trong DemoDataSeeder, chỉ dùng cho dữ liệu xem thử. API ở localhost:8001, database `badminton_tv1_preview` riêng, không dùng Neon. URL localhost chỉ mở trên máy chạy dev; bản Render chưa nhận các thay đổi này. Bản xem thử là tiến trình tạm, cần khởi động lại sau khi tắt máy/container.

## Ảnh từ API thật với dữ liệu xem thử

- [Hồ sơ desktop](profile-desktop.png) / [mobile](profile-mobile.png).
- [Quản lý user desktop](../../10-user-management/docs/users-desktop.png) / [mobile](../../10-user-management/docs/users-mobile.png).
- [Nhân viên mobile](../../10-user-management/docs/staff-mobile.png).
- [Nhật ký email](../../11-email/docs/email-desktop.png).

Không có secret, bearer token hoặc OTP còn hạn trong ảnh.

## Trước khi ghép/deploy

Chạy migration mới M01 và M11 trong môi trường đích (`php artisan migrate --force` trên server); không sửa/xóa migration cũ. Schema thêm 3 bảng auth_handoffs/email_deliveries/registration_requests, tổng 50 bảng thay cho 47 nếu bắt đầu từ schema hiện tại. Giữ APP_KEY, DB_URL và cấu hình phiên phù hợp. Không seed/reset database server để triển khai thay đổi này.

Đối chiếu cấu hình [Google/Facebook](SETUP.md) và [Mailtrap](../../11-email/docs/SETUP.md), nghiệm thu và ghi bằng chứng thật. Facebook xử lý sau theo yêu cầu; gửi OTP vào hộp thư khách cần chuyển từ Sandbox sang gửi thật. M05/M06/M14 do chủ module nối lời gọi theo hợp đồng M11. Phần PDF tổng hợp và kịch bản tích hợp cả 14 module là công việc nhóm còn lại.

## Bổ sung bắt buộc xác minh email khi đăng ký

Bộ 41 tests / 372 assertions đã bao gồm luồng mới. POST /auth/register trả 202 và không tạo user/token; verify-otp mới trả 201. Test PostgreSQL kiểm tra mã sai, hết hạn, quá số lần thử, dùng lại, sai email/challenge, resend cooldown và vô hiệu hóa thư cũ, username bị chiếm trong lúc chờ. Profile tạm mã hóa và chỉ chứa mật khẩu đã băm; sau thành công xóa profile/OTP/challenge.

Chrome với API thật/database badminton_tv1_preview: điền form → bước OTP, không có user/token; nhập mã sai bị chặn; mã đúng tạo CUSTOMER và vào /account. Kiểm tra màn hình 1440×1000 và 390×844 không tràn ngang. SMTP không được gửi trong browser test đợt 20/12 này; mã được đọc nội bộ từ bản ghi kiểm thử, không in vào log/ảnh.

Ảnh: [OTP đăng ký desktop](registration-code-desktop.png) / [mobile](registration-code-mobile.png). Ảnh hiển thị trạng thái nhập sai, không hiển thị mã hợp lệ.

Google client và Mailtrap Sandbox đã được người dùng nhập cấu hình; Facebook đang chờ Meta xác minh. Cập nhật 28/12: người dùng đã xác nhận Google đăng nhập và OTP tới hộp thư thật; Facebook/production email vẫn còn như mục cập nhật ở đầu tài liệu. Chi tiết xem M11/SETUP.md.

## OTP 60 giây (28/12/2026)

Đăng ký/quên mật khẩu phát OTP với hạn 60 giây. Kiểm thử thời gian thực thi giả lập chứng minh mã dùng được ở giây 59 và bị từ chối đúng giây 60. Đã chạy lại 41 tests / 372 assertions và frontend production build PASS. Email hiển thị 60 giây; màn đăng ký đếm ngược theo giây. Chỉ cập nhật local, chưa deploy Render.

## Mật khẩu mạnh và thông báo validation (28/12/2026)

Quy tắc tạo/đổi mật khẩu: từ 8 đến 128 ký tự, có chữ thường, chữ in hoa, số và ký tự đặc biệt (dấu câu/ký hiệu Unicode; khoảng trắng không thay thế ký tự đặc biệt). Áp dụng Backend + Frontend cho đăng ký, đặt lại mật khẩu, đổi mật khẩu trong hồ sơ và Admin tạo/đổi mật khẩu người dùng. Xác nhận mật khẩu bắt buộc và phải khớp; Admin chỉ sửa thông tin khác được bỏ trống mật khẩu để giữ nguyên. Không áp quy tắc tạo mật khẩu mới vào bước đăng nhập của tài khoản đã có.

M01/M10 dùng AccountValidation trả lỗi tiếng Việt cho trường bắt buộc, email sai, username sai/trùng và xác nhận mật khẩu. Frontend hiển thị quy tắc và thông báo native/alert tiếng Việt; quên mật khẩu chặn email rỗng/sai trước khi gửi request. Các trường tùy chọn vẫn theo hợp đồng API hiện có.

Đạt 41 backend tests / 372 assertions trên database riêng; 14 frontend tests; production build PASS. Chrome headless kiểm tra form đăng ký trống, thiếu từng nhóm ký tự, xác nhận không khớp đều không gọi API; mật khẩu hợp lệ đi tới bước OTP bằng API giả lập. Form quên mật khẩu hiển thị lỗi khi email rỗng/sai. Không gửi thêm thư thật trong các test này. Chỉ sửa M01/M10 và tài liệu TV1.

## Nền đăng nhập / đăng ký (28/12/2026)

Hai màn dùng AuthScene chung, nền navy–teal với họa tiết sân cầu và minh họa SVG vợt/quả cầu nội bộ. Card form trắng, bố cục hai cột desktop và một cột mobile. Không thêm thư viện hoặc tải ảnh từ dịch vụ ngoài. Build TypeScript/Vite đạt; Chrome kiểm tra 1440×1100 và 390×844 không tràn ngang.

Ảnh: [đăng nhập desktop](auth-login-desktop.png), [đăng ký desktop](auth-register-desktop.png), [đăng nhập mobile](auth-login-mobile.png), [đăng ký mobile](auth-register-mobile.png). Các ảnh chỉ có form rỗng, không chứa dữ liệu cá nhân/OTP.

## Nền ảnh theo hình tham khảo (28/12/2026)

Theo yêu cầu tiếp theo, đã thay minh họa SVG bằng ảnh nền tạo bằng imagegen theo hình tham khảo: mặt sân xanh, hai vợt với tay cầm hồng/mint và quả cầu xếp hình trái tim. Asset nằm trong module Authentication: assets/auth-court-heart.webp (298.810 bytes), được Vite đóng gói cùng ứng dụng; không phụ thuộc URL ảnh bên ngoài. Form sáng bên phải trên desktop; mobile hiển thị vùng ảnh phía trên form. Build PASS, Chrome 1440×1100 / 390×844 không tràn ngang; các ảnh auth-login/register-desktop/mobile đã cập nhật theo nền ảnh mới.

## Tách riêng vợt/cầu, đồng bộ màu website (28/12/2026)

Theo điều chỉnh tiếp theo, AuthScene chỉ giữ ảnh vợt/cầu có nền alpha trong suốt và dùng lại navy #102a43, teal #087e8b, điểm nhấn lime #b7e34b của storefront. Không còn dùng ảnh mặt sân xanh làm nền. Asset cuối: frontend/src/modules/authentication/assets/auth-court-heart-cutout.webp (463.736 bytes). File WebP giữ alpha; ảnh gốc generated PNG được giữ tại thư mục generated_images của công cụ. TypeScript/Vite build PASS; Chrome 1440×1100 / 390×844 không tràn ngang; ảnh auth-login/register-desktop/mobile cập nhật theo bố cục cuối.

Công cụ: image_gen tích hợp (built-in), transparent_background=true; không dùng CLI/API key.

Prompt chỉnh ảnh:

> Use case: background-extraction. Edit target: the provided photograph. Remove the entire green badminton court background, court lines, seams, texture, floor and floor shadows, including every green area inside the shuttlecock heart and inside/between racket strings. Output a genuinely transparent RGBA cutout. Preserve only the two overlapping black badminton rackets (mint and blush pink grips), the white shuttlecock lying on the strings, and the many white feather shuttlecocks arranged into a heart. Preserve the exact original shapes, arrangement, photographic feather detail, racket strings, proportions and object colors; no new objects, no rearrangement, no text or border. Keep fine individual strings with true transparency in each mesh opening, clean feather edges without green halos, and true transparent heart interior. Crop closer around the complete combined objects with a small transparent margin; keep every racket handle and the entire heart comfortably in frame. No checkerboard painted into the image, no colored background, no opaque shadow rectangle. This will be composited in CSS onto the existing website's navy #102a43 / teal #087e8b background.


### 28/12/2026 — Hoàn thiện phần TV1 có thể làm độc lập

- M01/M11: xác minh đăng ký OTP thành công tạo outbox welcome một lần, sau commit; SMTP lỗi vẫn trả đăng ký thành công và có tài khoản/token. Không gửi welcome trước xác minh.
- M11: thêm email thay đổi trạng thái đơn, event ID ổn định cho retry, template tiếng Việt và chống trùng sự kiện. Chưa nối lời gọi M06.
- M10: lịch sử mua Admin-only từ orders.user_id, API phân trang và tổng giá trị đơn hoàn tất; không lộ đơn cùng email nhưng khác user. Giữ lịch sử xóa mềm.
- M10: API/UI gán quyền nghiệp vụ cho nhân viên, cấu hình riêng, thu hồi token, middleware kiểm quyền thật. Chưa gắn route kho/đơn của người khác; có hợp đồng bàn giao.
- PHPUnit: **50 tests / 461 assertions PASS**, PostgreSQL 17 database `badminton_tv1_test` riêng. FE **14 tests PASS**, TypeScript/Vite build PASS.
- Playwright: thao tác checkbox lưu đúng JSON quyền, mở lịch sử và kiểm tra không tràn ngang ở 1440 và 390; API giả lập cho kiểm thử UI, không gọi là nghiệm thu tích hợp trình duyệt/API thật.
- Local preview: đã chạy migration mới chỉ thêm user_permission_settings trên `badminton_tv1_preview`, không reset/xóa dữ liệu. Không cập nhật Render, không gửi thư thật cho khách khi chạy test.
- Chi tiết và ảnh giao diện ở docs M10/M11. Facebook vẫn chờ xác minh Meta; gửi email trên server và tích hợp các module khác còn chờ.
