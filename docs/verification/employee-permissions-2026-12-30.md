# Employee promotions and reports permissions

The explicit employee grants `manage_promotions` and `view_reports` now control their live modules. Administrators retain access. Customer accounts cannot receive these grants through the employee-permission API.

- `manage_promotions`: list/detail/create/update promotions, toggle status, add/toggle coupons. Without the grant, the management endpoints return 403. The separate customer coupon-validation flow is unchanged.
- `view_reports`: sales/stock reports and CSV export, including shop-wide revenue. Grant this only to staff authorized to see financial figures. The dashboard retains its own scoped behavior.
- Changing grants revokes the employee's current tokens. The employee signs in again before using the new grants.
- The live management sidebar reads `/auth/permissions`, hides ungranted business modules and blocks their pages on direct navigation. Permission-loading failures do not display protected page content. APIs remain authoritative.
- Inventory reads remain allowed to staff by the existing backend policy; mutations require `manage_inventory`. The sidebar hides the inventory workspace when that grant is absent.

Verification: 42 tests / 335 assertions passed across EmployeeBusinessPermissionsTest, Promotions, Reports and UserManagement using an isolated PostgreSQL test database. This includes grant/revoke, invalidated old sessions, real promotion mutations/report export, customer/staff/admin access, and preventing an employee from granting themselves permissions. Browser checks also passed for hidden menus, denied direct URLs and retained admin access. No existing local employee grants were changed.

Manual check: sign in as admin, open Users → staff → Permissions; grant Promotions and/or Reports, save, then sign in as staff again. Revoke the grants and repeat. Do not enable Reports for staff who should not see shop-wide financial data.
