# M10 — Quản lý người dùng (backend)

**Chủ sở hữu: Mỹ (TV1).**

[Phạm vi và checklist](../../../../docs/features/10-user-management/README.md) · [Quy trình nhóm](../../../../docs/TEAM-WORKFLOW.md)

Namespace: `App\Modules\UserManagement`. Đặt controller/request tại `Http/`, nghiệp vụ tại `Services/`, model tại `Models/`. API được nạp từ `Routes/api.php` dưới prefix `/api/v1`; migration mới ở `Database/Migrations/`; seed ở `Database/Seeders/ModuleSeeder.php`; test ở `Tests/`. Không sửa migration lịch sử hoặc `routes/api.php` chung để thêm nghiệp vụ của module.
