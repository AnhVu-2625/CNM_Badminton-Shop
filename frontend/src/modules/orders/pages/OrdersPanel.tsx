import { ShieldCheck } from "lucide-react";
import "../../../shared/styles/management.css";
import { statusLabels } from "../../../shared/demo/index";
import { useManagement } from "../../../shared/management/context";
export function OrdersPanel() {
  const { admin, searchBox, orderTable, filteredOrders } = useManagement();
  return (
    <section className="mg-card">
      {!admin && (
        <div className="mg-info">
          <ShieldCheck size={17} /> Chỉ hiển thị các đơn hàng được phân công cho
          bạn.
        </div>
      )}
      {searchBox(
        "Tìm mã đơn, khách hàng, số điện thoại",
        Object.entries(statusLabels).filter(([key]) =>
          [
            "pending",
            "confirmed",
            "shipping",
            "completed",
            "cancelled",
          ].includes(key),
        ),
      )}
      {orderTable(filteredOrders)}
    </section>
  );
}
