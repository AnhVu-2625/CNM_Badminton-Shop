import { matchesOrder } from "../services/orderLogic";
import type { DemoHandler } from "../../../shared/api/demoTypes";
import { managementKey, readManagement } from "../../../shared/demo/store";
import { demoSession } from "../../authentication/demo/session";
import { catalog } from "../../catalog/demo/catalog";
import type { CustomerOrder } from "../services/orderApi";
import { cancelInState } from "../services/managementActions";
import type { DemoOrder } from "./types";

function toCustomerOrder(o: DemoOrder): CustomerOrder {
  const created_at = o.date + "T05:00:00Z";
  const products = catalog();
  return {
    id: o.id,
    code: o.code,
    status: o.status as CustomerOrder["status"],
    awaiting_payment: false,
    payment_status: o.paid ? "paid" : "unpaid",
    source: "online",
    payment_method: o.method.toLowerCase().startsWith("stripe") ? "stripe" : "cod",
    subtotal: o.subtotal ?? o.total,
    discount_amount: o.discount ?? 0,
    shipping_fee: o.shippingFee ?? 0,
    total: o.total,
    coupon_code: o.coupon ?? null,
    customer_name: o.customer,
    customer_email: null,
    customer_phone: o.phone,
    shipping_address: (o.address as Record<string, unknown>) ?? null,
    note: null,
    created_at,
    cancel_reason: o.cancelRequest ?? null,
    cancel_requested_at: o.cancelRequest ? created_at : null,
    cancel: o.cancelRequest
      ? "requested"
      : o.status === "pending" && !o.paid
        ? "now"
        : o.status === "pending" || (o.status === "confirmed" && !o.stringing)
          ? "request"
          : null,
    shipment: null,
    items: (o.items || []).map((line, i) => {
      const product = products.find((p) => p.id === line.product_id) || null;
      return {
        ...line,
        id: i + 1,
        variant_name: product?.variants.find((v) => v.id === line.variant_id)?.name || null,
        sku: product?.sku || "",
        line_total: line.quantity * line.unit_price,
        product,
      };
    }),
    timeline: [{ action: "placed", at: created_at, note: null }],
  };
}

export const handler: DemoHandler = async ({ path, method, params, body, response, fail }) => {
  if (!path.startsWith("/my/orders")) return undefined;
  const session = demoSession();
  if (!session) return fail("Vui lòng đăng nhập.", 401);
  const state = readManagement();
  const mine = state.orders.filter((o) => o.userId === session.user.id);
  const [, , , id, action] = path.split("/");

  if (!id) {
    const status = params.get("status");
    const found = mine.map(toCustomerOrder).filter((o) => matchesOrder(o, params.get("q") ?? ""));
    const counts: Record<string, number> = {};
    for (const order of found) counts[order.status] = (counts[order.status] ?? 0) + 1;
    const data = found.filter((o) => !status || o.status === status);
    return response({ data, counts, current_page: 1, last_page: 1, total: data.length });
  }
  const order = mine.find((o) => o.id === Number(id));
  if (!order) return fail("Không tìm thấy đơn hàng.", 404);
  if (action !== "cancel" || method !== "post") return response({ data: toCustomerOrder(order) });

  const allowed = toCustomerOrder(order).cancel;
  if (allowed === "now") cancelInState(state, order.id);
  else if (allowed === "request" && body.reason) order.cancelRequest = body.reason;
  else return fail(allowed === "request" ? "Vui lòng cho shop biết lý do hủy." : "Đơn này không thể hủy.");
  localStorage.setItem(managementKey, JSON.stringify(state));
  return response({
    data: toCustomerOrder(order),
    message: allowed === "now" ? "Đã hủy đơn hàng." : "Đã gửi yêu cầu hủy. Shop sẽ phản hồi sớm.",
  });
};
