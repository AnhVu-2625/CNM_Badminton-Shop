import type { RouteObject } from "react-router-dom";
import { demoMode } from "../../services/demo";
import { Guard } from "../../shared/auth/Guard";
import { AdminLayout } from "../../shared/layouts/AdminLayout";
import { AdminInventory } from "./pages/AdminInventory";

export const routes: RouteObject[] = [
  ...(!demoMode
    ? [
        {
          path: "/admin/inventory",
          element: (
            <Guard roles={["ADMIN", "EMPLOYEE"]}>
              <AdminLayout>
                <AdminInventory />
              </AdminLayout>
            </Guard>
          ),
        },
      ]
    : []),
];
