import type { RouteObject } from "react-router-dom";
import { demoMode } from "../../services/demo";
import { Guard } from "../../shared/auth/Guard";
import { AdminLayout } from "../../shared/layouts/AdminLayout";
import { Shell } from "../../shared/layouts/StoreShell";
import { AdminProducts } from "./pages/AdminProducts";
import { ModernHome } from "./pages/Home";
import { ProductDetail } from "./pages/ProductDetail";
import { ModernProducts } from "./pages/Products";
import "./store.css";

export const routes: RouteObject[] = [
  {
    path: "/",
    element: (
      <Shell>
        <ModernHome />
      </Shell>
    ),
  },
  {
    path: "/products",
    element: (
      <Shell>
        <ModernProducts />
      </Shell>
    ),
  },
  {
    path: "/products/:slug",
    element: (
      <Shell>
        <ProductDetail />
      </Shell>
    ),
  },
  ...(!demoMode
    ? [
        {
          path: "/admin/products",
          element: (
            <Guard roles={["ADMIN", "EMPLOYEE"]}>
              <AdminLayout>
                <AdminProducts />
              </AdminLayout>
            </Guard>
          ),
        },
      ]
    : []),
];
