import { ClipboardCheck } from "lucide-react";
import type { WorkspaceModule } from "../../shared/management/registry";
import { ManagementDialogs } from "./components/ManagementDialogs";
import "./management.css";
import { ApprovalsPanel } from "./pages/ApprovalsPanel";
export const management: WorkspaceModule[] = [
  {
    key: "approvals",
    title: (admin) => (admin ? "Duyệt yêu cầu" : "Yêu cầu của tôi"),
    icon: ClipboardCheck,
    order: 2,
    adminOnly: false,
    Page: ApprovalsPanel,
    Dialogs: ManagementDialogs,
  },
];
