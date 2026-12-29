import type { RouteObject } from "react-router-dom";
import { demoMode } from "../../services/demo";
import { Guard } from "../../shared/auth/Guard";
import { AdminLayout } from "../../shared/layouts/AdminLayout";
import { AdminApprovals } from "./pages/AdminApprovals";

export const routes: RouteObject[] = [
  ...(!demoMode
    ? [
        {
          path: "/admin/approvals",
          element: (
            <Guard roles={["ADMIN"]}>
              <AdminLayout>
                <AdminApprovals />
              </AdminLayout>
            </Guard>
          ),
        },
      ]
    : []),
  ...(!demoMode ? [{path:"/admin/product-requests",element:<Guard roles={["EMPLOYEE"]}><AdminLayout><AdminApprovals/></AdminLayout></Guard>}] : []),
];
