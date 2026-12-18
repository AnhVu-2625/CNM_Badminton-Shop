# M07 — Kho (backend)

**Chủ sở hữu: Thu (TV4).**

[Phạm vi và checklist](../../../../docs/features/07-inventory/README.md) · [Quy trình nhóm](../../../../docs/TEAM-WORKFLOW.md)

Namespace: `App\Modules\Inventory`. Đặt controller/request tại `Http/`, nghiệp vụ tại `Services/`, model tại `Models/`. API được nạp từ `Routes/api.php` dưới prefix `/api/v1`; migration mới ở `Database/Migrations/`; seed ở `Database/Seeders/ModuleSeeder.php`; test ở `Tests/`. Không sửa migration lịch sử hoặc `routes/api.php` chung để thêm nghiệp vụ của module.
