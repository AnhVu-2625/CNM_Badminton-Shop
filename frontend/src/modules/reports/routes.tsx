import type { RouteObject } from "react-router-dom";
import { demoMode } from "../../services/demo";
import { Guard } from "../../shared/auth/Guard";
import { AdminLayout } from "../../shared/layouts/AdminLayout";
import { AdminDashboard } from "./pages/AdminDashboard";

export const routes: RouteObject[] = [
  ...(!demoMode
    ? [
        {
          path: "/admin",
          element: (
            <Guard roles={["ADMIN", "EMPLOYEE"]}>
              <AdminLayout>
                <AdminDashboard />
              </AdminLayout>
            </Guard>
          ),
        },
      ]
    : []),
];
