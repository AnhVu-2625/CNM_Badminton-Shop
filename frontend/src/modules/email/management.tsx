import { Mail } from "lucide-react";
import type { WorkspaceModule } from "../../shared/management/registry";
import { EmailPanel } from "./pages/EmailPanel";
export const management: WorkspaceModule[] = [
  {
    key: "email",
    title: () => "Gửi email",
    icon: Mail,
    order: 91,
    adminOnly: true,
    Page: EmailPanel,
  },
];
