import { Tag } from "lucide-react";
import type { WorkspaceModule } from "../../shared/management/registry";
import "./management.css";
import { PromotionsPanel } from "./pages/PromotionsPanel";
export const management: WorkspaceModule[] = [
  {
    key: "promotions",
    title: (admin) => (admin ? "Khuyến mãi" : "Tra cứu khuyến mãi"),
    icon: Tag,
    order: 6,
    adminOnly: false,
    Page: PromotionsPanel,
  },
];
