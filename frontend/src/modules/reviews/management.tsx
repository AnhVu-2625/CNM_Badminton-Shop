import { MessageSquareQuote } from "lucide-react";
import type { WorkspaceModule } from "../../shared/management/registry";
import { AdminReviewsPanel } from "./pages/AdminReviewsPanel";
import "./reviews.css";

export const management: WorkspaceModule[] = [
  {
    key: "reviews",
    title: () => "Kiểm duyệt đánh giá",
    icon: MessageSquareQuote,
    order: 6,
    adminOnly: true,
    Page: AdminReviewsPanel,
  },
];
