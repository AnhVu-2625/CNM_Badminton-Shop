// Pure rules shared by the pages, the demo adapter and the tests. No browser or React imports here.

export const MAX_PER_LINE = 99;
export const FREE_SHIPPING_FROM = 1_000_000;
export const SHIPPING_FEE = 30_000;

/** Mirrors PricingService on the server. Only demo mode charges with it; the live pages show server numbers. */
export function totals(subtotal: number, discount = 0) {
  const applied = Math.min(discount, subtotal);
  const shipping_fee = subtotal === 0 || subtotal >= FREE_SHIPPING_FROM ? 0 : SHIPPING_FEE;
  return {
    subtotal,
    discount: applied,
    shipping_fee,
    total: subtotal - applied + shipping_fee,
    free_shipping_from: FREE_SHIPPING_FROM,
    free_shipping_remaining: Math.max(0, FREE_SHIPPING_FROM - subtotal),
  };
}

/** Turns typed text into a quantity the line accepts, or null when it is not a number. */
export function parseQuantity(text: string, max: number): number | null {
  if (!/^\d+$/.test(text.trim())) return null;
  return Math.min(Math.max(1, Number(text)), Math.max(1, Math.min(max, MAX_PER_LINE)));
}

export function normalizePhone(value: string) {
  return value.replace(/[\s.\-()]/g, "").replace(/^\+?84/, "0");
}

export type DeliveryForm = {
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  line1: string;
  ward: string;
  city: string;
};
export type FieldErrors = Partial<Record<keyof DeliveryForm, string>>;

export function validateDelivery(form: DeliveryForm, usesSavedAddress: boolean): FieldErrors {
  const errors: FieldErrors = {};
  if (form.customer_email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.customer_email.trim()))
    errors.customer_email = "Email chưa đúng định dạng.";
  if (usesSavedAddress) return errors;
  if (!form.customer_name.trim()) errors.customer_name = "Nhập họ tên người nhận.";
  if (!/^0\d{9,10}$/.test(normalizePhone(form.customer_phone)))
    errors.customer_phone = "Số điện thoại chưa đúng, ví dụ 0901234567.";
  if (!form.line1.trim()) errors.line1 = "Nhập số nhà, tên đường.";
  if (!form.city.trim()) errors.city = "Nhập tỉnh/thành phố.";
  return errors;
}

/** Laravel reports nested fields as "shipping_address.line1"; the form calls it "line1". */
export function serverFieldErrors(errors: Record<string, string[]> | undefined): FieldErrors {
  return Object.fromEntries(
    Object.entries(errors || {}).map(([key, messages]) => [key.replace("shipping_address.", ""), messages[0]]),
  );
}

/** Mirrors CouponService on the server, for demo mode. Cancelled orders give the code back. */
export function couponRefusal(code: string, newCustomersOnly: boolean, orders: { coupon?: string; status: string }[]) {
  const kept = orders.filter((order) => order.status !== "cancelled");
  if (kept.some((order) => order.coupon === code)) return "Bạn đã dùng mã này rồi. Mỗi tài khoản chỉ được dùng một lần.";
  if (newCustomersOnly && kept.length) return "Mã này chỉ dành cho khách mới, chưa có đơn hàng nào.";
  return null;
}

type Point = [number, number];
const FLIGHT: [Point, Point, Point] = [[14, 52], [170, -30], [306, 52]];
const NET_AT = 0.72;

/** Where the shuttle is on its way over the net: it only crosses once free shipping is reached. */
export function shuttleFlight(subtotal: number, target: number) {
  const progress = target > 0 ? Math.min(1, Math.max(0, subtotal / target)) : 1;
  const t = progress === 1 ? 1 : progress * NET_AT;
  const mix = (a: Point, b: Point): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const [start, peak, end] = FLIGHT;
  const a = mix(start, peak), b = mix(peak, end), at = mix(a, b);
  return {
    progress,
    x: at[0],
    y: at[1],
    angle: (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI,
    path: `M${start} Q${a.map((n) => n.toFixed(1))} ${at.map((n) => n.toFixed(1))}`,
  };
}
