import type { RouteObject } from "react-router-dom";
import { Guard } from "../../shared/auth/Guard";
import { Shell } from "../../shared/layouts/StoreShell";
import { LoginFirst } from "./components/LoginFirst";
import { CartPage } from "./pages/CartPage";
import { Checkout } from "./pages/Checkout";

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
        <Guard roles={["CUSTOMER"]}>
          <Checkout />
        </Guard>
      </Shell>
    ),
  },
];
