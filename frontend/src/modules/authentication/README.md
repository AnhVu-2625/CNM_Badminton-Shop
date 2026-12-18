# M01 — Xác thực và tài khoản (frontend)

**Chủ sở hữu: Mỹ (TV1).**

[Phạm vi và checklist](../../../../docs/features/01-authentication/README.md) · [Quy trình nhóm](../../../../docs/TEAM-WORKFLOW.md)

Đặt trang tại `pages/`, component tại `components/`, xử lý/API tại `services/`, dữ liệu mẫu tại `demo/`, test tại `tests/`. Router tự đọc `routes.tsx`; khu vực quản trị đọc `management.tsx` nếu có; adapter mẫu đọc `demo/handler.ts`; seed đọc `demo/management-seed.ts`. Không thêm feature vào `App.tsx` hoặc sửa trang module khác.

## Kiểm thử phiên lưu trên trình duyệt

Chạy từ thư mục `frontend/` với Node hỗ trợ TypeScript stripping:

```powershell
node --experimental-strip-types --test src/modules/authentication/tests/storedSession.test.mjs
```

Bao phủ dữ liệu phiên cũ thiếu roles, JSON lỗi, sai định dạng quyền, thiếu token, phiên hợp lệ và storage bị chặn. Phiên không hợp lệ được loại bỏ, giữ nguyên giỏ khách để tránh trang trắng khi đổi từ bản cũ sang API thật.
