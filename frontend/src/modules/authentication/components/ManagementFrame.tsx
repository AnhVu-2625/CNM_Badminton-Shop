import type { ReactNode } from "react";
import { AdminLayout } from "../../../shared/layouts/AdminLayout";
import { AccountNavigation } from "./AccountNavigation";
export function ManagementFrame({ children }: { children: ReactNode }) {
  return (
    <AdminLayout>
      <AccountNavigation />
      {children}
    </AdminLayout>
  );
}
