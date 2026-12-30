import "../../../shared/styles/management.css";
import { statusLabels, type DemoOrder } from "../../../shared/demo/index";
import type { ManagementBase } from "../../../shared/management/model";
/** The demo report covers all sample orders, or only those of its last days. */
export const ordersInPeriod = (orders: DemoOrder[], period: string) =>
  orders.filter((order) => period === "all" || order.date >= "2026-12-13");

export function createActions(core: ManagementBase) {
  const { admin, state, period } = core;
  function exportReport() {
    if (!admin) return;
    const list = ordersInPeriod(state.orders, period);
    const csv =
      "\ufeffMã đơn,Ngày,Trạng thái,Tổng tiền,Thanh toán\n" +
      list
        .map((o) =>
          [o.code, o.date, statusLabels[o.status], o.total, o.paid ? "Đã thanh toán" : "Chưa thanh toán"].join(","),
        )
        .join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "bao-cao-demo.csv";
    a.click();
    URL.revokeObjectURL(url);
  }
  return { exportReport };
}
