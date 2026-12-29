import type { RouteObject } from "react-router-dom";
import { demoMode } from "../../services/demo";
import { Guard } from "../../shared/auth/Guard";
import { AdminLayout } from "../../shared/layouts/AdminLayout";
import { AdminPromotions } from "./pages/AdminPromotions";

export const routes: RouteObject[] = [
  ...(!demoMode
    ? [
        {
          path: "/admin/promotions",
          element: (
            <Guard roles={["ADMIN", "EMPLOYEE"]}>
              <AdminLayout>
                <AdminPromotions />
              </AdminLayout>
            </Guard>
          ),
        },
      ]
    : []),
];
