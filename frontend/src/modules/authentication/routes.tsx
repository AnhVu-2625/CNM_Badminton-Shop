import type { RouteObject } from "react-router-dom";
import { Shell } from "../../shared/layouts/StoreShell";
import { AuthCallback } from "./pages/AuthCallback";
import { ForgotPassword } from "./pages/ForgotPassword";
import { Profile } from "./pages/Profile";
import { Login } from "./pages/Login";
import { Register } from "./pages/Register";

export const routes: RouteObject[] = [
  {
    path: "/account",
    element: (
      <Shell>
        <Profile />
      </Shell>
    ),
  },
  {
    path: "/login",
    element: <Login />,
  },
  {
    path: "/register",
    element: <Register />,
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
