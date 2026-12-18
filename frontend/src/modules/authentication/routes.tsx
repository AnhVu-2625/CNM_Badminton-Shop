import type { RouteObject } from "react-router-dom";
import { Shell } from "../../shared/layouts/StoreShell";
import { AuthCallback } from "./pages/AuthCallback";
import { ForgotPassword } from "./pages/ForgotPassword";
import { Login } from "./pages/Login";
import { Register } from "./pages/Register";

export const routes: RouteObject[] = [
  {
    path: "/login",
    element: (
      <Shell>
        <Login />
      </Shell>
    ),
  },
  {
    path: "/register",
    element: (
      <Shell>
        <Register />
      </Shell>
    ),
  },
  {
    path: "/forgot-password",
    element: (
      <Shell>
        <ForgotPassword />
      </Shell>
    ),
  },
  { path: "/auth/callback", element: <AuthCallback /> },
];
