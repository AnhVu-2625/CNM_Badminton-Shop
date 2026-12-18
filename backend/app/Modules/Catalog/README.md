# M02 — Sản phẩm, danh mục và thương hiệu (backend)

**Chủ sở hữu: Quốc (TV5).**

[Phạm vi và checklist](../../../../docs/features/02-catalog/README.md) · [Quy trình nhóm](../../../../docs/TEAM-WORKFLOW.md)

Namespace: `App\Modules\Catalog`. Đặt controller/request tại `Http/`, nghiệp vụ tại `Services/`, model tại `Models/`. API được nạp từ `Routes/api.php` dưới prefix `/api/v1`; migration mới ở `Database/Migrations/`; seed ở `Database/Seeders/ModuleSeeder.php`; test ở `Tests/`. Không sửa migration lịch sử hoặc `routes/api.php` chung để thêm nghiệp vụ của module.
