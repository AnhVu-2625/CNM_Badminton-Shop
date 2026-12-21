import { ShieldCheck } from "lucide-react";
import "../../../shared/styles/management.css";
import { statusLabels } from "../../../shared/demo/index";
import { useManagement } from "../../../shared/management/context";
export function OrdersPanel() {
  const { admin, searchBox, orderTable, filteredOrders, orders, setSelected, setModal } = useManagement();
  const requests = orders.filter((o) => o.cancelRequest);
  return (
    <section className="mg-card">
      {!admin && (
        <div className="mg-info">
          <ShieldCheck size={17} /> Chỉ hiển thị các đơn hàng được phân công cho
          bạn.
        </div>
      )}
      {requests.map((order) => (
        <div className="mg-info" key={order.id}>
          Khách yêu cầu hủy đơn {order.code}.
          <button
            className="mg-text-button"
            onClick={() => {
              setSelected(order.id);
              setModal("order");
            }}
          >
            Xem yêu cầu
          </button>
        </div>
      ))}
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
