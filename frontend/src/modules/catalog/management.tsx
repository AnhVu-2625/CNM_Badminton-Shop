import { Package } from "lucide-react";
import { useManagement } from "../../shared/management/context";
import type { WorkspaceModule } from "../../shared/management/registry";
import { ManagementDialogs } from "./components/ManagementDialogs";
import "./management.css";
import { ProductsPanel } from "./pages/ProductsPanel";
function Actions() {
  const { admin, openProduct } = useManagement();
  return (
    <button className="mg-button" onClick={() => openProduct()}>
      + {admin ? "Thêm sản phẩm" : "Gửi yêu cầu mới"}
    </button>
  );
}
export const management: WorkspaceModule[] = [
  {
    key: "products",
    title: (admin) => (admin ? "Quản lý sản phẩm" : "Sản phẩm"),
    icon: Package,
    order: 1,
    adminOnly: false,
    Page: ProductsPanel,
    Dialogs: ManagementDialogs,
    Actions: Actions,
  },
];
