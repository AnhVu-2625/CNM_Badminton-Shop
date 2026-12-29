import "../../../shared/styles/management.css";
import type { DemoOrder, ManagementState } from "../../../shared/demo/index";
import { statusLabels } from "../../../shared/demo/index";
import type { ManagementBase } from "../../../shared/management/model";

/** Statuses a demo order may move to; mirrors OrderWorkflow on the server. */
function nextStatuses(order: DemoOrder): string[] {
  if (order.cancelRequest) return [];
  const transitions: Record<string, string[]> = {
    pending: ["confirmed", "cancelled"],
    confirmed: ["shipping", ...(order.stringing ? [] : ["cancelled"])],
    shipping: ["completed"],
  };
  return transitions[order.status] || [];
}
export function cancelInState(state: ManagementState, id: number) {
  const order = state.orders.find((o) => o.id === id)!;
  order.status = "cancelled";
  delete order.cancelRequest;
  if (order.items && !order.stockReturned) {
    for (const line of order.items) {
      const product = state.products.find((p) => p.id === line.product_id);
      if (product) product.stock += line.quantity;
    }
    order.stockReturned = true;
  }
}
export function createActions(core: ManagementBase) {
  const { update } = core;
  function changeOrder(order: DemoOrder, status: string) {
    if (!nextStatuses(order).includes(status)) return;
    update((d) => {
      if (status === "cancelled") return cancelInState(d, order.id);
      const o = d.orders.find((o) => o.id === order.id)!;
      o.status = status;
      if (status === "completed") o.paid = true;
    }, `Đơn ${order.code}: ${statusLabels[status]}`);
  }
  function answerCancel(order: DemoOrder, approve: boolean) {
    if (!order.cancelRequest) return;
    update(
      (d) => {
        if (approve) cancelInState(d, order.id);
        else delete d.orders.find((o) => o.id === order.id)!.cancelRequest;
      },
      `Đơn ${order.code}: ${approve ? "đồng ý" : "từ chối"} yêu cầu hủy`,
    );
  }
  return { changeOrder, answerCancel };
}
