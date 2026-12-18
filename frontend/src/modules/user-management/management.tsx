import { Users } from "lucide-react";
import type { WorkspaceModule } from "../../shared/management/registry";
import { PeoplePanel } from "./pages/PeoplePanel";
export const management: WorkspaceModule[] = [
  {
    key: "people",
    title: (admin) => (admin ? "Người dùng" : "Tra cứu khách hàng"),
    icon: Users,
    order: 5,
    adminOnly: false,
    Page: PeoplePanel,
  },
];
