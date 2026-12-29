import type { RouteObject } from "react-router-dom";
import { demoMode } from "../../services/demo";
import { Guard } from "../../shared/auth/Guard";
import { AdminLayout } from "../../shared/layouts/AdminLayout";
import { Shell } from "../../shared/layouts/StoreShell";
import { Suspense } from "react";
import "./utilities.css";

import { Tools, Settings } from "./pages/LazyPages";

export const routes: RouteObject[] = demoMode
  ? []
  : [
      {
        path: "/utilities",
        element: (
          <Shell>
            <Suspense fallback={<p>Đang tải tiện ích…</p>}>
              <Tools />
            </Suspense>
          </Shell>
        ),
      },
      {
        path: "/admin/utilities",
        element: (
          <Guard roles={["ADMIN"]}>
            <AdminLayout>
              <Suspense fallback={<p>Đang tải cấu hình…</p>}>
                <Settings />
              </Suspense>
            </AdminLayout>
          </Guard>
        ),
      },
    ];
