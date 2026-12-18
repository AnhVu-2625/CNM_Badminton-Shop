import { Boxes } from "lucide-react";
import type { WorkspaceModule } from "../../shared/management/registry";
import { ManagementDialogs } from "./components/ManagementDialogs";
import "./management.css";
import { InventoryPanel } from "./pages/InventoryPanel";
export const management: WorkspaceModule[] = [
  {
    key: "inventory",
    title: () => "Kho hàng",
    icon: Boxes,
    order: 4,
    adminOnly: false,
    Page: InventoryPanel,
    Dialogs: ManagementDialogs,
  },
];
