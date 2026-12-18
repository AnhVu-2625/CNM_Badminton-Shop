import { Navigate } from "react-router-dom";
import {
  demoHome,
  demoSession,
} from "../../modules/authentication/demo/session";
import { demoMode } from "../../services/demo";

import { useAuth } from "./AuthProvider";
export function Guard({
  children,
  roles,
}: {
  children: React.ReactNode;
  roles?: string[];
}) {
  const { user } = useAuth();

  const actual = demoMode ? demoSession()?.user : user;

  if (!actual) return <Navigate to="/login" replace />;

  if (roles && !roles.some((r) => actual.roles.includes(r as any)))
    return <Navigate to={demoMode ? demoHome(actual) : "/"} replace />;

  return <>{children}</>;
}
