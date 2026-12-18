import "../../../shared/styles/management.css";
import type { DemoOrder } from "../../../shared/demo/index";
import { statusLabels } from "../../../shared/demo/index";
import type { ManagementBase } from "../../../shared/management/model";
export function createActions(core: ManagementBase) {
  const { update } = core;
  function changeOrder(order: DemoOrder, status: string) {
    const transitions: Record<string, string[]> = {
      pending: ["confirmed", "cancelled"],
      confirmed: ["shipping", ...(order.stringing ? [] : ["cancelled"])],
      shipping: ["completed"],
    };
    if (!transitions[order.status]?.includes(status)) return;
    update((d) => {
      const o = d.orders.find((o) => o.id === order.id)!;
      o.status = status;
      if (status === "completed") o.paid = true;
      if (status === "cancelled" && o.items && !o.stockReturned) {
        for (const line of o.items) {
          const product = d.products.find((p) => p.id === line.product_id);
          if (product) product.stock += line.quantity;
        }
        o.stockReturned = true;
      }
    }, `Đơn ${order.code}: ${statusLabels[status]}`);
  }
  return { changeOrder };
}
