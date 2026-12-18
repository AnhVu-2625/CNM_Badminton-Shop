import type { ReactNode } from "react";
import { createContext, useContext } from "react";
import { createActions as catalogActions } from "../../modules/catalog/services/managementActions";
import { createActions as inventoryActions } from "../../modules/inventory/services/managementActions";
import { createActions as ordersActions } from "../../modules/orders/services/managementActions";
import { createActions as productapprovalsActions } from "../../modules/product-approvals/services/managementActions";
import { createActions as reportsActions } from "../../modules/reports/services/managementActions";
import type { WorkspaceProps } from "./model";
import { useManagementBase } from "./model";
function useModel(props: WorkspaceProps) {
  const core = useManagementBase(props);
  return {
    ...core,
    ...catalogActions(core),
    ...productapprovalsActions(core),
    ...ordersActions(core),
    ...inventoryActions(core),
    ...reportsActions(core),
  };
}
export type ManagementContext = ReturnType<typeof useModel>;
const Context = createContext<ManagementContext | null>(null);
export function ManagementProvider({
  children,
  ...props
}: WorkspaceProps & { children: ReactNode }) {
  const model = useModel(props);
  return <Context.Provider value={model}>{children}</Context.Provider>;
}
export function useManagement() {
  const ctx = useContext(Context);
  if (!ctx) throw new Error("ManagementProvider missing");
  return ctx;
}
