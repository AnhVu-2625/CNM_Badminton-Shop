import type { RouteObject } from "react-router-dom";
import { demoMode } from "../../services/demo";
import { Guard } from "../../shared/auth/Guard";
import { AdminLayout } from "../../shared/layouts/AdminLayout";
import { Shell } from "../../shared/layouts/StoreShell";
import { AdminOrders } from "./pages/AdminOrders";
import { MyOrders } from "./pages/MyOrders";

export const routes: RouteObject[] = [
  {
    path: "/my-orders",
    element: (
      <Shell>
        <MyOrders />
      </Shell>
    ),
  },
  ...(!demoMode
    ? [
        {
          path: "/admin/orders",
          element: (
            <Guard roles={["ADMIN", "EMPLOYEE"]}>
              <AdminLayout>
                <AdminOrders />
              </AdminLayout>
            </Guard>
          ),
        },
      ]
    : []),
];
