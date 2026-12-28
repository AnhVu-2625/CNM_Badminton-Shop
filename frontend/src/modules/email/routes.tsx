import type { RouteObject } from "react-router-dom";
import { demoMode } from "../../services/demo";
import { Guard } from "../../shared/auth/Guard";
import { ManagementFrame } from "../authentication/components/ManagementFrame";
import { EmailPanel } from "./pages/EmailPanel";
export const routes: RouteObject[] = demoMode
  ? []
  : [
      {
        path: "/admin/emails",
        element: (
          <Guard roles={["ADMIN"]}>
            <ManagementFrame>
              <EmailPanel />
            </ManagementFrame>
          </Guard>
        ),
      },
    ];
