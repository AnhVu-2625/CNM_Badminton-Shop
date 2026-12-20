import type { RouteObject } from "react-router-dom";
import { demoMode } from "../../services/demo";
import { Guard } from "../../shared/auth/Guard";
import { AdminLayout } from "../../shared/layouts/AdminLayout";
import { Shell } from "../../shared/layouts/StoreShell";
import { AdminReviewsPanel } from "./pages/AdminReviewsPanel";
import { MyReviewsPage } from "./pages/MyReviewsPage";
import "./reviews.css";

export const routes: RouteObject[] = [
  {
    path: "/my-reviews",
    element: (
      <Guard roles={["CUSTOMER", "EMPLOYEE", "ADMIN"]}>
        <Shell>
          <MyReviewsPage />
        </Shell>
      </Guard>
    ),
  },
  ...(!demoMode
    ? [
        {
          path: "/admin/reviews",
          element: (
            <Guard roles={["ADMIN"]}>
              <AdminLayout>
                <AdminReviewsPanel />
              </AdminLayout>
            </Guard>
          ),
        },
      ]
    : []),
];
