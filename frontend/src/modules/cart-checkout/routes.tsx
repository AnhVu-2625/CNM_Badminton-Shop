import type { RouteObject } from "react-router-dom";
import { Guard } from "../../shared/auth/Guard";
import { Shell } from "../../shared/layouts/StoreShell";
import { CartPage } from "./pages/CartPage";
import { Checkout } from "./pages/Checkout";

export const routes: RouteObject[] = [
  {
    path: "/cart",
    element: (
      <Shell>
        <CartPage />
      </Shell>
    ),
  },
  {
    path: "/checkout",
    element: (
      <Shell>
        <Guard roles={["CUSTOMER"]}>
          <Checkout />
        </Guard>
      </Shell>
    ),
  },
];
