import type { RouteObject } from "react-router-dom";
import { demoMode } from "../../services/demo";
import { Guard } from "../../shared/auth/Guard";
import { AdminLayout } from "../../shared/layouts/AdminLayout";
import { AdminDashboard } from "./pages/AdminDashboard";
import { Reports } from "./pages/Reports";

const staff = (page: React.ReactNode) => (
  <Guard roles={["ADMIN", "EMPLOYEE"]}>
    <AdminLayout>{page}</AdminLayout>
  </Guard>
);

// Demo mode shows its own dashboard and report in the workspace (management.tsx).
export const routes: RouteObject[] = demoMode
  ? []
  : [
      { path: "/admin", element: staff(<AdminDashboard />) },
      { path: "/admin/reports", element: staff(<Reports />) },
    ];
