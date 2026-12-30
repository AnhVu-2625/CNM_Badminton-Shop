import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { api } from "../../services/api";
import { demoMode } from "../../services/demo";
import { useAuth } from "./AuthProvider";

const Context = createContext<{loading: boolean; failed: boolean; can: (permission: string) => boolean}>({ loading: true, failed: false, can: () => false });
export const useWorkspacePermissions = () => useContext(Context);

export function WorkspacePermissions({ children }: { children: ReactNode }) {
  const { user, token } = useAuth();
  const { pathname } = useLocation();
  const admin = !!user?.roles.includes("ADMIN");
  const key = `${token}:${pathname}`;
  const [state, setState] = useState({ key: "", permissions: [] as string[], failed: false });
  useEffect(() => {
    if (admin || demoMode) return;
    let current = true;
    const load = () => {
      api.get<{data: string[]}>("/auth/permissions")
        .then(({data}) => { if (current) setState({key, permissions: data.data, failed: false}); })
        .catch(() => { if (current) setState({key, permissions: [], failed: true}); });
    };
    load();
    window.addEventListener("focus", load);
    return () => { current = false; window.removeEventListener("focus", load); };
  }, [admin, key]);
  const loading = !admin && !demoMode && state.key !== key;
  return <Context.Provider value={{loading, failed: !admin && state.key === key && state.failed,
    can: (permission) => admin || (demoMode ? true : !loading && !state.failed && state.permissions.includes(permission))}}>{children}</Context.Provider>;
}

export function workspacePermission(path: string): string | undefined {
  if (path.startsWith("/admin/reports")) return "view_reports";
  if (path.startsWith("/admin/promotions")) return "manage_promotions";
  if (path.startsWith("/admin/orders") || path.startsWith("/admin/payments")) return "manage_orders";
  if (path.startsWith("/admin/inventory")) return "manage_inventory";
  if (path.startsWith("/admin/counter")) return "use_pos";
  if (path.startsWith("/admin/products") || path.startsWith("/admin/product-requests")) return "manage_products";
}
