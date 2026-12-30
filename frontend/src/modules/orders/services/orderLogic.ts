// Labels and rules for showing orders. No browser or React imports here, so tests can load it directly.

export type OrderStatus = "pending" | "confirmed" | "processing" | "shipping" | "completed" | "cancelled" | "returned";
type StatusSource = { status: string; awaiting_payment?: boolean; cancel_requested_at?: string | null };

export const STATUS_LABELS: Record<string, string> = {
  pending: "Chờ xác nhận",
  confirmed: "Đã xác nhận",
  processing: "Đang chuẩn bị",
  shipping: "Đang giao",
  completed: "Hoàn thành",
  cancelled: "Đã hủy",
  returned: "Đã trả hàng",
};
export const FILTERS = ["pending", "confirmed", "shipping", "completed", "cancelled"] as const;

/** Card and bank transfer orders share "pending" in the database but customers must know they still have to pay. */
export function statusLabel(order: StatusSource) {
  return order.awaiting_payment ? "Chờ thanh toán" : (STATUS_LABELS[order.status] ?? order.status);
}

export const PAYMENT_STATUS: Record<string, string> = {
  unpaid: "Chưa thanh toán",
  pending: "Đang chờ thanh toán",
  paid: "Đã thanh toán",
  failed: "Thanh toán thất bại",
  refunded: "Đã hoàn tiền",
  partial_refund: "Đã hoàn một phần",
};
export const PAYMENT_METHOD: Record<string, string> = {
  cod: "Thanh toán khi nhận hàng",
  stripe: "Thẻ qua Stripe",
  bank_transfer: "Chuyển khoản",
  pos_cash: "Tiền mặt tại quầy",
  pos_transfer: "Chuyển khoản tại quầy",
};
export const EVENT_LABELS: Record<string, string> = {
  placed: "Đã đặt hàng",
  confirmed: "Shop đã xác nhận đơn",
  shipping: "Đã giao cho đơn vị vận chuyển",
  delivery_failed: "Giao chưa thành công",
  completed: "Đã giao thành công",
  cancelled: "Đơn đã hủy",
  cancel_requested: "Khách yêu cầu hủy đơn",
  cancel_rejected: "Shop từ chối yêu cầu hủy",
  assigned: "Phân công xử lý",
  payment_received: "Shop đã nhận tiền chuyển khoản",
  refunded: "Shop đã hoàn tiền",
  sold_at_counter: "Bán tại quầy",
};

/** Work lists of the order page. The dashboard links here by the same ids, so its numbers match. */
export const QUEUE_LABELS: Record<string, string> = {
  open: "Đang xử lý",
  late: "Trễ hạn xử lý",
  to_confirm: "Cần xác nhận",
  awaiting_transfer: "Chờ nhận chuyển khoản",
  cancel_requests: "Yêu cầu hủy",
  needs_refund: "Cần hoàn tiền",
  unassigned: "Chưa ai nhận",
  mine: "Của tôi",
  my_work: "Việc của tôi",
};
export const queueLink = (queue: string) => `/admin/orders?queue=${queue}`;

/** What to tell the customer after "Mua lại" when some lines could not be added. */
export function buyAgainProblem(failed: { name: string; reason: string }[], total: number): string | null {
  if (!failed.length) return null;
  const reasons = failed.map(({ name, reason }) => `${name}: ${reason}`).join(" ");
  return failed.length < total
    ? `Đã thêm ${total - failed.length}/${total} sản phẩm vào giỏ. ${reasons}`
    : `Chưa thêm được sản phẩm nào vào giỏ. ${reasons}`;
}

const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase();
/** Finds an order by its code or a product in it, with or without Vietnamese accents. */
export function matchesOrder(order: { code: string; items: { product_name: string }[] }, search: string) {
  const wanted = plain(search.trim());
  return [order.code, ...order.items.map((line) => line.product_name)].some((text) => plain(text).includes(wanted));
}

const STEPS = ["pending", "confirmed", "shipping", "completed"];
/** Index of the current step on the delivery track, or -1 for orders that left it. */
export function trackStep(status: string) {
  return STEPS.indexOf(status === "processing" ? "confirmed" : status);
}
export const TRACK_LABELS = ["Đặt hàng", "Xác nhận", "Đang giao", "Hoàn thành"];

export function addressText(address: Record<string, unknown> | null | undefined) {
  return ["line1", "line2", "ward", "district", "city"]
    .map((key) => address?.[key])
    .filter(Boolean)
    .join(", ");
}

/** Checkout stores "Sân cầu lông" in line2 when the customer chose delivery to a court. */
export function deliveryText(address: Record<string, unknown> | null) {
  const area = address?.district || address?.ward || address?.city;
  if (address?.line2 === "Sân cầu lông") return `Giao tại sân ${address.line1 ?? ""}`.trim();
  return area ? `Giao tới ${area}` : "";
}

export const CHANNELS: Record<string, string> = { online: "Trực tuyến", pos: "Tại quầy" };
/** Where the goods go, in a few words. */
export function placeText(order: {
  source: string;
  shipping_address: Record<string, unknown> | null;
  customer_phone: string;
}) {
  return order.source === "pos" ? "Nhận tại cửa hàng" : deliveryText(order.shipping_address) || order.customer_phone;
}

/** Pieces in an order, not lines. */
export const itemCount = (items: { quantity: number }[]) => items.reduce((sum, item) => sum + item.quantity, 0);

/** Shop time, whatever the device is set to. */
export function dateTime(value: string) {
  return new Date(value).toLocaleString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Drops empty values so the address bar and the request only carry real filters. */
export function toQuery(filters: Record<string, string | number | null | undefined>) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) if (value) query.set(key, String(value));
  return query.toString();
}
