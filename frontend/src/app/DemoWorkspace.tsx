import ManagementDemo from "../shared/management/ManagementWorkspace";

import { useAuth } from "../shared/auth/AuthProvider";
import { Guard } from "../shared/auth/Guard";
export function Workspace({ role }: { role: "admin" | "employee" }) {
  const { user, logout } = useAuth();
  return (
    <Guard roles={[role === "admin" ? "ADMIN" : "EMPLOYEE"]}>
      <ManagementDemo
        workspaceRole={role}
        currentUser={user!}
        logout={logout}
      />
    </Guard>
  );
}
