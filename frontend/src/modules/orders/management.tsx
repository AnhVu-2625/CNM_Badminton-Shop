import { ShoppingBag } from "lucide-react";
import type { WorkspaceModule } from "../../shared/management/registry";
import { ManagementDialogs } from "./components/ManagementDialogs";
import "./management.css";
import { OrdersPanel } from "./pages/OrdersPanel";
export const management: WorkspaceModule[] = [
  {
    key: "orders",
    title: () => "Đơn hàng",
    icon: ShoppingBag,
    order: 3,
    adminOnly: false,
    Page: OrdersPanel,
    Dialogs: ManagementDialogs,
  },
];
