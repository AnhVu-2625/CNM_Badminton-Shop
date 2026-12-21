import type { RouteObject } from "react-router-dom";
import { demoMode } from "../../services/demo";
import { Guard } from "../../shared/auth/Guard";
import { AdminLayout } from "../../shared/layouts/AdminLayout";
import { Shell } from "../../shared/layouts/StoreShell";
import { AdminOrderDetail } from "./pages/AdminOrderDetail";
import { AdminOrders } from "./pages/AdminOrders";
import { MyOrderDetail } from "./pages/MyOrderDetail";
import { MyOrders } from "./pages/MyOrders";

const store = (page: React.ReactNode) => <Shell>{page}</Shell>;
const admin = (page: React.ReactNode) => (
  <Guard roles={["ADMIN", "EMPLOYEE"]}>
    <AdminLayout>{page}</AdminLayout>
  </Guard>
);

export const routes: RouteObject[] = [
  { path: "/my-orders", element: store(<MyOrders />) },
  { path: "/my-orders/:id", element: store(<MyOrderDetail />) },
  // Demo mode manages orders in its own workspace (management.tsx).
  ...(!demoMode
    ? [
        { path: "/admin/orders", element: admin(<AdminOrders />) },
        { path: "/admin/orders/:id", element: admin(<AdminOrderDetail />) },
      ]
    : []),
];
