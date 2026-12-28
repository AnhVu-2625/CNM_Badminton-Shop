import { UserRound } from "lucide-react";
import type { WorkspaceModule } from "../../shared/management/registry";
import { Profile } from "./pages/Profile";
export const management: WorkspaceModule[] = [
  {
    key: "account",
    title: () => "Hồ sơ của tôi",
    icon: UserRound,
    order: 90,
    adminOnly: false,
    Page: Profile,
  },
];
