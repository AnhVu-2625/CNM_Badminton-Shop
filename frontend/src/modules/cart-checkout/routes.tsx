import type { RouteObject } from "react-router-dom";
import { demoMode } from "../../services/demo";
import { Guard } from "../../shared/auth/Guard";
import { AdminLayout } from "../../shared/layouts/AdminLayout";
import { Shell } from "../../shared/layouts/StoreShell";
import { LoginFirst } from "./components/LoginFirst";
import { CartPage } from "./pages/CartPage";
import { Checkout } from "./pages/Checkout";
import { CounterSale } from "./pages/CounterSale";

export const routes: RouteObject[] = [
  {
    path: "/cart",
    element: (
      <Shell>
        <LoginFirst next="/cart">
          <CartPage />
        </LoginFirst>
      </Shell>
    ),
  },
  {
    path: "/checkout",
    element: (
      <Shell>
        <LoginFirst next="/checkout">
          <Guard roles={["CUSTOMER"]}>
            <Checkout />
          </Guard>
        </LoginFirst>
      </Shell>
    ),
  },
  // Counter sales need the real API; demo mode has its own management workspace.
  ...(!demoMode
    ? [
        {
          path: "/admin/counter",
          element: (
            <Guard roles={["ADMIN", "EMPLOYEE"]}>
              <AdminLayout>
                <CounterSale />
              </AdminLayout>
            </Guard>
          ),
        },
      ]
    : []),
];
