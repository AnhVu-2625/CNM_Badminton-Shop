import type { RouteObject } from "react-router-dom";
import { demoMode } from "../../services/demo";
import { Guard } from "../../shared/auth/Guard";
import { AdminLayout } from "../../shared/layouts/AdminLayout";
import { Shell } from "../../shared/layouts/StoreShell";
import { AdminPayments } from "./pages/AdminPayments";
import { PaymentResult } from "./pages/PaymentResult";

export const routes: RouteObject[] = [
  ...(!demoMode
    ? [
        {
          path: "/payment/result",
          element: (
            <Guard roles={["CUSTOMER"]}>
              <Shell>
                <PaymentResult />
              </Shell>
            </Guard>
          ),
        },
        {
          path: "/admin/payments",
          element: (
            <Guard roles={["ADMIN", "EMPLOYEE"]}>
              <AdminLayout>
                <AdminPayments />
              </AdminLayout>
            </Guard>
          ),
        },
      ]
    : []),
];
