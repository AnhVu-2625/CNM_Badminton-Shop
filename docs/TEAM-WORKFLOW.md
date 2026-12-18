# Làm việc theo module và hạn chế xung đột merge

## Phạm vi riêng

[README chính](../README.md) có bảng 14 cặp thư mục Backend/Frontend và 5 người. [module-ownership.json](../config/module-ownership.json) là bản máy đọc được.

Quốc (TV5) làm sản phẩm trong `backend/app/Modules/Catalog/` và `frontend/src/modules/catalog/`; Huyền (TV3) làm đơn trong `Orders/` và `orders/`. Không thêm nghiệp vụ vào controller, trang hay router lớn dùng chung.

## Chuẩn bị database trên máy mỗi thành viên

Làm theo [DATABASE.md](DATABASE.md): khởi tạo PostgreSQL Docker, chạy migration/seed, đăng nhập Adminer và cập nhật schema theo module. Mỗi người có database local riêng; source Git chứa migration/seeder để tái tạo dữ liệu.

## Backend

- Namespace `App\Modules\<Module>`, tương thích PSR-4 hiện có.
- Route riêng tại `Routes/api.php`, tự nạp dưới `/api/v1`; giữ middleware xác thực/phân quyền trong module.
- Controller/request ở `Http/`, model ở `Models/`, nghiệp vụ ở `Services/`.
- Checkout M04 đã tách khỏi Orders M06; tính giảm giá ở M08; tra cứu kho M07 và khách hàng M10 tách khỏi dashboard M13.
- Migration mới ở `Database/Migrations/`, provider tự nạp. Không di chuyển/đổi tên/sửa migration lịch sử trong `backend/database/migrations/`. Timestamp phải tuân thứ tự khóa ngoại.
- Seed ở `Database/Seeders/ModuleSeeder.php`. Seeder chung chạy fixture nền rồi các seed module theo tên thư mục. Phụ thuộc seed mới phải chốt ở PR tích hợp.
- Test ở `Tests/Feature/` hoặc `Tests/Unit/`; PHPUnit đã có suite `Modules`.
- Blade ở `Resources/views/`; namespace là tên module viết thường, ví dụ `email::confirmation`.

## Frontend

- `App.tsx` chỉ ghép provider/router; mỗi module xuất `routes: RouteObject[]` từ `routes.tsx`, router tự khám phá.
- `management.tsx` xuất `management: WorkspaceModule[]` để tự ghép menu/trang/action/dialog quản trị; không thêm nhánh nghiệp vụ vào layout chung.
- Trang ở `pages/`, component ở `components/`, xử lý/API ở `services/`, CSS nằm trong module. Không ghi đè selector module khác.
- `demo/handler.ts` xuất `handler: DemoHandler`; trả `undefined` nếu không xử lý request. Adapter tự ghép, không thêm endpoint vào file chung.
- `demo/management-seed.ts` xuất `seed()`, chỉ trả dữ liệu của module. Store tự ghép: M02 sản phẩm, M03 yêu cầu, M06 đơn, M08 mã, M10 người dùng. Kiểu dữ liệu mẫu cũng ở module.
- State UI mới đặt trong component/hook module. Không nhồi nghiệp vụ mới vào `shared/management/model.tsx`; thay hợp đồng chung cần PR tích hợp.
- Khung quản trị dùng `shared/management/ManagementWorkspace.tsx`; dữ liệu mẫu chung xuất từ `shared/demo/index.ts`. Không thêm nghiệp vụ module vào các entry point chung.
- Module còn thiếu chức năng có thư mục/route rỗng; có cấu trúc không đồng nghĩa hoàn thiện nghiệp vụ.

## Phần chung phải phối hợp

| Phần | Quy tắc |
|---|---|
| `frontend/src/shared/`, `frontend/src/app/` | Chỉ định một người thực hiện trong PR tích hợp; Mỹ (TV1) điều phối và các bên liên quan review |
| HTTP client, auth context, kiểu chung | Dùng một bản, review và test xuyên vai trò |
| Provider/config/bootstrap/router gốc | Không đăng ký thủ công từng feature khi đã có tự nạp |
| Dependency và lockfile | Gom nhu cầu trong PR riêng; không sửa lockfile bằng tay |
| Migration lịch sử, fixture nền | Đóng băng; thêm migration/seed tại module |
| Đơn–thanh toán–kho | Huyền (TV3) + Thu (TV4) chốt transaction, tổng tiền, trạng thái, webhook và trừ/hoàn tồn |
| Catalog–duyệt–gợi ý–đánh giá | Vũ (TV2) + Quốc (TV5) + Huyền (TV3) chốt API/kiểu/quyền |
| Email, căng cước, báo cáo, khóa ngoại | PR tích hợp có review các bên và test xuyên module |

Không có cấu trúc nào bảo đảm tuyệt đối không xung đột Git. Mục tiêu: công việc độc lập không sửa cùng file, phần liên quan vẫn thống nhất trước.

## Quy trình

1. Nhánh từ nhánh chung mới nhất, ví dụ `feature/tv2-m03-product-approval`.
2. Chốt API/schema/quyền trước khi làm phần liên quan module khác.
3. Sửa trong thư mục được giao, kiểm tra trước commit:

   ```powershell
   python scripts/check-module-ownership.py --member TV2 --worktree
   ```

4. Kiểm tra các commit so với nhánh chung:

   ```powershell
   python scripts/check-module-ownership.py --member TV2 --base origin/Demo_Badminton_Shop
   ```

5. Lệnh báo file phần chung/module người khác và trả lỗi. PR tích hợp đã thống nhất dùng `--allow-integration`, chỉ bỏ qua phần chung, không bỏ qua module người khác. Đây là công cụ review, không phải bảo mật.
6. Chạy `npm --prefix frontend run build` và test FE/BE liên quan. Dùng database kiểm thử riêng theo [DATABASE.md](DATABASE.md); kiểm tra biến môi trường khi chạy test trong Docker, không reset database phát triển để thử.
7. PR nhỏ có module, ảnh, API/schema/config thay đổi, người phối hợp và kết quả kiểm thử.

## Xác minh kiến trúc

```powershell
python scripts/check-module-structure.py
```

Kiểm tra 14 cặp thư mục, chủ sở hữu và các điểm tự nạp. `backend/tests/Feature/ModuleArchitectureTest.php` kiểm tra API/model/guard. Backend có `.env.testing` với SQLite bộ nhớ và khóa công khai chỉ dành cho test; không dùng trên production. Cache sinh ra không commit. Có thể dùng PHP/Composer trong container sẵn có.

## Phối hợp liên module

| Luồng | Người phối hợp | Nội dung phải chốt |
|---|---|---|
| Xác thực và quyền API | Mỹ (TV1) + cả nhóm | Token, payload user, lỗi 401/403, kiểm tra khóa/thu hồi quyền ở Backend |
| Đặt hàng → Stripe → kho → trạng thái đơn | Huyền (TV3) + Thu (TV4) | Transaction, số tiền từ Backend, thời hạn chờ, webhook chống trùng, hoàn kho một lần |
| Duyệt sản phẩm và kho | Vũ (TV2) + Quốc (TV5) + Thu (TV4) | Duyệt không tự tăng tồn; biến thể và lịch sử giao dịch kho |
| Giảm giá và số tiền thanh toán | Thu (TV4) + Huyền (TV3) | Công thức tổng tiền, snapshot giá, đơn vị tiền, điều kiện mã |
| Email theo sự kiện | Mỹ (TV1) + Huyền (TV3) + Thu (TV4) | Gửi sau commit, retry, tránh gửi trùng, lỗi email không làm hỏng đơn |
| Căng cước và nhắc cước | Vũ (TV2) + Huyền (TV3) + Thu (TV4) + Mỹ (TV1) | Loại cước/mức căng/phí theo dòng đơn; trừ tồn cước; hủy trước xác nhận; nhắc sau hoàn thành |
| Chatbot và gợi ý sản phẩm | Quốc (TV5) + Vũ (TV2) + Huyền (TV3) | Dữ liệu thật, sản phẩm còn hàng, bộ quy tắc chung, chỉ đơn của user hiện tại |
| Đánh giá sau mua | Quốc (TV5) + Huyền (TV3) | Quyền đánh giá dựa vào dòng đơn đã hoàn thành |
| Báo cáo doanh thu | Huyền (TV3) + Thu (TV4) | Quy tắc đơn hợp lệ, hoàn tiền và khoảng thời gian |

## Cân tải và trách nhiệm bàn giao

Điểm trong [README](../README.md#phân-công-cho-5-thành-viên) là ước lượng tương đối cho cả Backend, Frontend, database, kiểm thử và báo cáo; không phải số giờ hoặc đánh giá năng lực. Quốc phụ trách chatbot; Vũ có hai module vì M14 gồm sáu tiện ích.

Hằng tuần và sau mỗi mốc tích hợp, mỗi người ghi việc còn lại, vướng mắc và bằng chứng tại [TODO](../TODO.md). Nếu tải thực tế lệch đáng kể, nhóm chuyển một đầu việc con có phạm vi, người nhận, file phụ trách và tiêu chí nghiệm thu rõ ràng; cập nhật phân công liên quan trước khi làm. Không để hai người cùng sửa một file độc lập.

Mỹ điều phối tích hợp và ghép báo cáo. Từng người tự triển khai, kiểm thử, sửa lỗi và viết phần báo cáo của mình; việc điều phối không bao gồm làm thay phần chưa hoàn thành của người khác.

## Điều kiện hoàn thành module

- UI đúng actor, responsive; có trạng thái tải, lỗi và rỗng.
- Chạy với Laravel API và PostgreSQL; validation, phân quyền Backend và nghiệp vụ đúng.
- Có kiểm thử trường hợp đúng, sai, sai quyền và tích hợp với module phụ thuộc.
- Có hợp đồng API/schema, cấu hình, ảnh và phần báo cáo tại `docs/features/<module>/docs/`.
- Chủ sở hữu cập nhật checklist và bằng chứng PR/kết quả test ở TODO; màn demo hoặc route rỗng chưa đủ để tick hoàn thành.
