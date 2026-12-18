import type { RouteObject } from "react-router-dom";
import { Navigate, useRoutes } from "react-router-dom";
import { demoMode } from "../services/demo";
import { Shell } from "../shared/layouts/StoreShell";
import { Workspace } from "./DemoWorkspace";
import { LegacyWorkspace } from "./LegacyWorkspace";
const featureModules = import.meta.glob<{ routes: RouteObject[] }>(
  "../modules/*/routes.tsx",
  { eager: true },
);
const routes: RouteObject[] = [
  ...(demoMode
    ? [
        { path: "/admin/*", element: <Workspace role="admin" /> },
        { path: "/employee/*", element: <Workspace role="employee" /> },
        { path: "/demo/:role/*", element: <LegacyWorkspace /> },
      ]
    : []),
  ...Object.keys(featureModules)
    .sort()
    .flatMap((key) => featureModules[key].routes),
  { path: "/demo", element: <Navigate to="/login" replace /> },
  {
    path: "*",
    element: (
      <Shell>
        <div className="container-page" style={{ padding: 40 }}>
          Không tìm thấy trang.
        </div>
      </Shell>
    ),
  },
];
export function ApplicationRoutes() {
  return useRoutes(routes);
}
