import { BarChart3, LayoutDashboard } from "lucide-react";
import { useManagement } from "../../shared/management/context";
import type { WorkspaceModule } from "../../shared/management/registry";
import { ManagementDialogs } from "./components/ManagementDialogs";
import "./management.css";
import { DashboardPanel } from "./pages/DashboardPanel";
import { ReportsPanel } from "./pages/ReportsPanel";
function ResetAction() {
  const { setModal } = useManagement();
  return (
    <button className="mg-button secondary" onClick={() => setModal("reset")}>
      Đặt lại demo
    </button>
  );
}
function ExportAction() {
  const { exportReport } = useManagement();
  return (
    <button className="mg-button" onClick={exportReport}>
      Xuất CSV
    </button>
  );
}
export const management: WorkspaceModule[] = [
  {
    key: "dashboard",
    title: () => "Tổng quan",
    icon: LayoutDashboard,
    order: 0,
    adminOnly: false,
    Page: DashboardPanel,
    Dialogs: ManagementDialogs,
    Actions: ResetAction,
  },
  {
    key: "reports",
    title: () => "Báo cáo",
    icon: BarChart3,
    order: 7,
    adminOnly: true,
    Page: ReportsPanel,
    Actions: ExportAction,
  },
];
