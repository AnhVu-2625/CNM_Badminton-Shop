# Badminton Shop — Website bán đồ cầu lông

Dự án gồm **14 module, 4 actor, 5 thành viên**. Công nghệ: **Laravel + React TypeScript + Vite + Tailwind + PostgreSQL**. Backend khai báo Laravel `^13.17` trong `backend/composer.json`.

**Hạn nộp: 08/01/2027. Bàn giao: source code và báo cáo PDF.**

## Phạm vi và tình trạng

Actor: **Admin, Nhân viên, Khách hàng, Khách vãng lai**. Quản trị hiển thị chức năng theo vai trò; khách hàng và khách vãng lai dùng giao diện cửa hàng.

Hiện có giao diện dữ liệu mẫu và nền tảng Laravel API/model/migration; tải sản phẩm và đăng nhập đã được kiểm tra qua API với PostgreSQL. **Chưa hoàn thành đủ 14 module trên Backend thật.** Stripe, OAuth, Mailtrap, chatbot AI và các nghiệp vụ còn thiếu cần tiếp tục triển khai, cấu hình và kiểm thử PostgreSQL.

## Bắt đầu nhận việc

- [Phân công 5 thành viên](#phân-công-cho-5-thành-viên): phạm vi và tải ước lượng.
- [TODO.md](TODO.md): công việc chi tiết, file bắt đầu, tiến độ và bằng chứng nghiệm thu.
- [TEAM-WORKFLOW.md](docs/TEAM-WORKFLOW.md): quy trình phối hợp, phần dùng chung và điều kiện bàn giao.
- [DATABASE.md](docs/DATABASE.md): PostgreSQL trên Docker, xem bảng, migration và kiểm thử database.

Mỗi người phụ trách Backend + Frontend + database + kiểm thử + phần báo cáo của module mình. Chỉ cập nhật tiến độ tại TODO để tránh nhiều bản trạng thái khác nhau.

## Cấu trúc làm việc chính thức

Đã tách code thực thi thành **14 module trong cả Backend và Frontend**. `docs/features/` chứa đặc tả/tài liệu từng module; không phải nơi viết code chạy.

```text
backend/app/Modules/<Module>/
├── Http/Controllers/             # Controller của module
├── Http/Requests/                # Validation
├── Models/
├── Services/
├── Routes/api.php                # Tự nạp dưới /api/v1
├── Database/Migrations/          # Migration mới của module
├── Database/Seeders/ModuleSeeder.php
├── Resources/views/
└── Tests/{Feature,Unit}/

frontend/src/modules/<module>/
├── pages/
├── components/
├── services/
├── demo/                         # Handler, seed, kiểu dữ liệu mẫu
├── tests/
├── routes.tsx                    # Tự nạp route FE
├── management.tsx                # Menu/trang/action quản trị nếu có
└── *.css                        # Style riêng của module

frontend/src/shared/             # Phiên, layout, API registry, UI và hợp đồng chung
frontend/src/app/                # Ghép các module thành ứng dụng
docs/features/<số-module>/docs/         # Tài liệu/báo cáo của từng module
```

### Đường dẫn của 14 module

| Module và đặc tả | Chủ sở hữu | Backend | Frontend |
|---|---|---|---|
| [M01 — Xác thực và tài khoản](docs/features/01-authentication/README.md) | Mỹ (TV1) | [Authentication](backend/app/Modules/Authentication/) | [authentication](frontend/src/modules/authentication/) |
| [M02 — Sản phẩm, danh mục và thương hiệu](docs/features/02-catalog/README.md) | Quốc (TV5) | [Catalog](backend/app/Modules/Catalog/) | [catalog](frontend/src/modules/catalog/) |
| [M03 — Duyệt yêu cầu sản phẩm](docs/features/03-product-approvals/README.md) | Vũ (TV2) | [ProductApprovals](backend/app/Modules/ProductApprovals/) | [product-approvals](frontend/src/modules/product-approvals/) |
| [M04 — Giỏ hàng và đặt hàng](docs/features/04-cart-checkout/README.md) | Huyền (TV3) | [CartCheckout](backend/app/Modules/CartCheckout/) | [cart-checkout](frontend/src/modules/cart-checkout/) |
| [M05 — Thanh toán](docs/features/05-payments/README.md) | Thu (TV4) | [Payments](backend/app/Modules/Payments/) | [payments](frontend/src/modules/payments/) |
| [M06 — Đơn hàng](docs/features/06-orders/README.md) | Huyền (TV3) | [Orders](backend/app/Modules/Orders/) | [orders](frontend/src/modules/orders/) |
| [M07 — Kho](docs/features/07-inventory/README.md) | Thu (TV4) | [Inventory](backend/app/Modules/Inventory/) | [inventory](frontend/src/modules/inventory/) |
| [M08 — Khuyến mãi](docs/features/08-promotions/README.md) | Thu (TV4) | [Promotions](backend/app/Modules/Promotions/) | [promotions](frontend/src/modules/promotions/) |
| [M09 — Đánh giá sản phẩm](docs/features/09-reviews/README.md) | Quốc (TV5) | [Reviews](backend/app/Modules/Reviews/) | [reviews](frontend/src/modules/reviews/) |
| [M10 — Quản lý người dùng](docs/features/10-user-management/README.md) | Mỹ (TV1) | [UserManagement](backend/app/Modules/UserManagement/) | [user-management](frontend/src/modules/user-management/) |
| [M11 — Gửi email — Mailtrap](docs/features/11-email/README.md) | Mỹ (TV1) | [Email](backend/app/Modules/Email/) | [email](frontend/src/modules/email/) |
| [M12 — Chatbot trợ lý](docs/features/12-chatbot/README.md) | Quốc (TV5) | [Chatbot](backend/app/Modules/Chatbot/) | [chatbot](frontend/src/modules/chatbot/) |
| [M13 — Thống kê và báo cáo](docs/features/13-reports/README.md) | Huyền (TV3) | [Reports](backend/app/Modules/Reports/) | [reports](frontend/src/modules/reports/) |
| [M14 — Tư vấn và tiện ích cầu lông](docs/features/14-badminton-utilities/README.md) | Vũ (TV2) | [BadmintonUtilities](backend/app/Modules/BadmintonUtilities/) | [badminton-utilities](frontend/src/modules/badminton-utilities/) |

Route, menu và dữ liệu mẫu được nạp theo module. Phần dùng chung và hợp đồng liên module phải phối hợp theo [TEAM-WORKFLOW](docs/TEAM-WORKFLOW.md).

## Phân công cho 5 thành viên

Phân công: **Mỹ (TV1), Vũ (TV2), Huyền (TV3), Thu (TV4), Quốc (TV5)**. Mỗi người phụ trách trọn gói **Backend + Frontend + dữ liệu + kiểm thử + phần báo cáo** của module mình.

| Thành viên | Module | Công việc chính | Tải ước lượng |
|---|---|---|---|
| **[Mỹ (TV1)](TODO.md#tv1--m01-m10-m11)** | M01, M10, M11 | Xác thực/password, Google/Facebook, người dùng/phân quyền, email Mailtrap; điều phối tích hợp | **20 điểm** |
| **[Vũ (TV2)](TODO.md#tv2--m03-m14)** | M03, M14 | Duyệt đề xuất sản phẩm; chọn/so sánh vợt, size giày, căng cước, mua kèm và nhắc lịch | **20 điểm** |
| **[Huyền (TV3)](TODO.md#tv3--m04-m06-m13)** | M04, M06, M13 | Giỏ/gộp giỏ, checkout, đơn hàng; dashboard/báo cáo/CSV | **21 điểm** |
| **[Thu (TV4)](TODO.md#tv4--m05-m07-m08)** | M05, M07, M08 | Stripe/webhook/hoàn tiền, kho/kiểm kê, khuyến mãi/mã giảm giá | **21 điểm** |
| **[Quốc (TV5)](TODO.md#tv5--m02-m09-m12)** | M02, M09, M12 | Catalog/biến thể/ảnh, đánh giá sau mua, chatbot dùng dữ liệu thật | **20 điểm** |

**Cách cân tải:** điểm là ước lượng tương đối cho Backend + Frontend + database + kiểm thử + báo cáo, không phải số giờ cam kết hoặc đánh giá năng lực cá nhân. Mỹ có 18 điểm module + 2 điểm điều phối; Vũ 20; Huyền 21; Thu 21; Quốc 20.

**Quốc phụ trách chatbot** theo phân công nhóm. Catalog đi cùng chatbot để thuận tiện lấy dữ liệu tư vấn; đánh giá bổ sung nghiệp vụ sau mua. Vũ nhận 2 module vì M14 có 6 tiện ích, tính 15 điểm, cộng M03 là 5 điểm. Huyền làm báo cáo gắn với dữ liệu đơn hàng. Mỗi module có một chủ sở hữu chính.

**Ranh giới phối hợp:** Quốc cung cấp catalog cho Vũ và nhận sản phẩm đã duyệt từ Vũ; Huyền tích hợp đơn với thanh toán/tồn của Thu và căng cước của Vũ; Mỹ cung cấp xác thực/email. Mỗi người tự viết, kiểm thử và sửa phần báo cáo của mình; Mỹ ghép bản chung, không phải viết thay báo cáo hoặc sửa thay toàn bộ code của các thành viên.

**Rà lại tải hằng tuần và sau mỗi mốc tích hợp:** từng người ghi việc còn lại và vướng mắc trong TODO. Nếu lệch thực tế, chuyển một đầu việc con có phạm vi/test/bàn giao rõ ràng và cập nhật tài liệu; không giao hai người cùng sửa một file. Điểm giúp cân phân công ban đầu, không bảo đảm thời gian thực tế bằng nhau.

## Mốc đề xuất

| Thời gian | Mục tiêu |
|---|---|
| 16–20/12/2026 | Chốt phân công, API/schema, môi trường và khung module |
| 21–28/12/2026 | Hoàn thiện chức năng từng module và tích hợp liên tục |
| 29/12/2026–03/01/2027 | Nối trọn luồng tài khoản, mua hàng, Stripe, kho, email, AI và tiện ích |
| 04–07/01/2027 | Kiểm thử 4 actor, sửa lỗi, hoàn thiện PDF và kịch bản demo |
| 08/01/2027 | Kiểm tra, bàn giao source và PDF |

Đây là kế hoạch đề xuất, không phải trạng thái đã hoàn thành.

## Chạy bản dữ liệu mẫu

```powershell
cd frontend
npm ci
npm run dev:demo
```

Mở http://127.0.0.1:5173/login. Tài khoản `admin`, `staff`, `customer`, mật khẩu chung `Password@123`; tương ứng vào `/admin`, `/employee`, `/`. Có thể đăng nhập bằng email `admin@badminton.local`, `staff@badminton.local`, `customer@badminton.local`. Chỉ dùng các tài khoản này cho bản mẫu. Xem [hướng dẫn dữ liệu mẫu](frontend/MANAGEMENT-DEMO.md).

## Website online Render

Đã chuẩn bị [hướng dẫn và cấu hình deploy Render](docs/DEPLOY-RENDER.md) để có link HTTPS mở bằng điện thoại. Cần tạo tài khoản/liên kết GitHub và hoàn tất triển khai; chưa có URL website công khai.

## Database online Neon

Đã có PostgreSQL trên Neon phục vụ tích hợp nhóm. Xem [cấu hình cloud, cách chạy và quay lại local](docs/DATABASE-CLOUD.md). Docker local vẫn giữ riêng; dữ liệu hai nơi không tự đồng bộ.

## Khởi tạo PostgreSQL trên Docker

Mở Docker Desktop, chạy tại gốc dự án:

```powershell
# Lần đầu, kèm dữ liệu mẫu
powershell -NoProfile -File scripts/Start-Database.ps1 -Seed
# Những lần sau, không nạp lại seed
powershell -NoProfile -File scripts/Start-Database.ps1
```

PostgreSQL: `127.0.0.1:5433`, database `badminton_shop`, user `badminton`. Xem bảng tại [Adminer](http://127.0.0.1:8081), server `postgres`; mật khẩu lấy từ `POSTGRES_APP_PASSWORD` trong `.env` gốc. Mỗi người tạo database local riêng theo [DATABASE.md](docs/DATABASE.md).

## Chạy Frontend nối API PostgreSQL bằng Docker

Sau khi khởi tạo database theo [DATABASE.md](docs/DATABASE.md), chạy từ gốc dự án:

```powershell
docker compose --profile app up -d --build api
```

Mở terminal khác:

```powershell
cd frontend
npm ci
# Lần đầu nếu chưa có .env: Copy-Item .env.example .env
# VITE_API_URL=http://localhost:8000/api/v1
npm run dev -- --host 127.0.0.1 --strictPort
```

Mở **http://localhost:5173** (đúng origin CORS mặc định). Backend: `http://localhost:8000/api/v1`. Chạy `npm run dev` dùng API thật; `npm run dev:demo` dùng dữ liệu trình duyệt. API Docker dùng PostgreSQL qua `postgres:5432`. Các luồng/module chưa triển khai đầy đủ vẫn cần hoàn thiện theo TODO.

Cấu hình Mailtrap, Google/Facebook, Stripe và nhà cung cấp chatbot trong `backend/.env` theo module tương ứng; khóa dịch vụ đặt ở Backend. Không sao chép đè `.env` đã cấu hình hoặc commit bí mật. Hướng dẫn kết nối và kiểm thử database nằm trong [DATABASE.md](docs/DATABASE.md).

## Giao diện responsive

Giữ bảng màu navy/teal/lime, bố cục thích ứng với điện thoại, máy tính bảng và máy tính. Đã kiểm tra các trang hiện có ở chiều rộng 320, 360, 390, 768, 1024, 1280, 1440, 1920 và 2560px; menu quản trị chuyển thành ngăn đóng/mở, bảng rộng cuộn trong vùng riêng. Đã kiểm tra thêm xoay ngang, menu bằng bàn phím và chatbot trên màn hình nhỏ. Kiểm tra bố cục dùng dữ liệu mẫu; tải sản phẩm/đăng nhập cũng được kiểm tra qua API thật.

Khi thêm trang: dùng lưới có cột co được (`minmax(min(100%, 300px), 1fr)`), đặt bảng trong vùng `overflow-x: auto`, không đặt chiều rộng tối thiểu vượt màn hình và giữ cỡ chữ input tối thiểu 16px trên điện thoại. Style dùng chung tại `frontend/src/shared/styles/`, style nghiệp vụ đặt trong module được giao.
