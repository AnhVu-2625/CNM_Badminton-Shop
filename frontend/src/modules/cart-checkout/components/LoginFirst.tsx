import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../../../shared/auth/AuthProvider";

/** Guests may fill a cart, but must log in to see it. `next` tells the login page where they were going. */
export function LoginFirst({ next, children }: { next: string; children: ReactNode }) {
  const { user } = useAuth();
  return user ? children : <Navigate to={`/login?next=${encodeURIComponent(next)}`} replace />;
}
