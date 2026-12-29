import type { RouteObject } from "react-router-dom";
import { demoMode } from "../../services/demo";
import { Guard } from "../../shared/auth/Guard";
import { ManagementFrame } from "../authentication/components/ManagementFrame";
import { PeoplePanel } from "./pages/PeoplePanel";
export const routes: RouteObject[] = demoMode
  ? []
  : [
      {
        path: "/admin/users",
        element: (
          <Guard roles={["ADMIN"]}>
            <ManagementFrame>
              <PeoplePanel />
            </ManagementFrame>
          </Guard>
        ),
      },
      {
        path: "/employee/customers",
        element: (
          <Guard roles={["EMPLOYEE"]}>
            <ManagementFrame>
              <PeoplePanel />
            </ManagementFrame>
          </Guard>
        ),
      },
    ];
