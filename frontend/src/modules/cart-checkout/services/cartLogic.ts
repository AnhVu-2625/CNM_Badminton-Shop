// Pure rules shared by the pages, the demo adapter and the tests. No browser or React imports here.

import { isSoldOut } from "../../catalog/services/stock.ts";

export const MAX_PER_LINE = 99;
const FREE_SHIPPING_FROM = 1_000_000;
const SHIPPING_FEE = 30_000;

/** Mirrors PricingService on the server. Only demo mode charges with it; the live pages end up with server numbers. */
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

type OrderLine = { issue: string | null; line_total: number; quantity: number };
/** Sold out and withdrawn lines cannot be ordered. A line with too many can, once its quantity is lowered. */
export const canOrder = (line: OrderLine) => line.issue !== "unavailable" && line.issue !== "out_of_stock";

/** Totals of the selected lines, shown until the server has priced them with the coupon. */
export function chosenSummary(lines: OrderLine[]) {
  return {
    ...totals(lines.filter(canOrder).reduce((sum, line) => sum + line.line_total, 0)),
    item_count: lines.reduce((sum, line) => sum + line.quantity, 0),
    has_issues: lines.some((line) => line.issue !== null),
  };
}

/** Address of the checkout page. Without variants it orders the whole cart. */
export function checkoutPath(variantIds?: number[], coupon?: string) {
  const query = new URLSearchParams();
  if (variantIds) query.set("items", variantIds.join("-"));
  if (coupon) query.set("coupon", coupon);
  return query.size ? `/checkout?${query}` : "/checkout";
}
/** Reads the variants back from that address. */
export function chosenVariants(items: string | null): number[] | undefined {
  const ids = (items ?? "").split("-").map(Number).filter((id) => Number.isSafeInteger(id) && id > 0);
  return ids.length ? ids : undefined;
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
  if (kept.some((order) => order.coupon === code))
    return "Bạn đã dùng mã này rồi. Mỗi tài khoản chỉ được dùng một lần.";
  if (newCustomersOnly && kept.length) return "Mã này chỉ dành cho khách mới, chưa có đơn hàng nào.";
  return null;
}

type Point = [number, number];
const FLIGHT: [Point, Point, Point] = [
  [44, 82],
  [160, 11],
  [276, 58],
];
const NET_AT = 0.44;

/** Where the shuttle is on its way over the net: it only crosses once free shipping is reached. */
export function shuttleFlight(subtotal: number, target: number) {
  const progress = target > 0 ? Math.min(1, Math.max(0, subtotal / target)) : 1;
  const t = progress === 1 ? 1 : progress * NET_AT;
  const mix = (a: Point, b: Point): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const [start, peak, end] = FLIGHT;
  const a = mix(start, peak),
    b = mix(peak, end),
    at = mix(a, b);
  return {
    progress,
    x: at[0],
    y: at[1],
    angle: (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI,
    route: `M${start} Q${peak} ${end}`,
    path: `M${start} Q${a.map((n) => n.toFixed(1))} ${at.map((n) => n.toFixed(1))}`,
  };
}

type SuggestedVariant = { id: number; is_active?: boolean; inventory?: { quantity: number; reserved_quantity?: number } };
type InCart = { id: number; name: string; category?: { slug: string }; brand?: { slug: string } };
type Suggested = InCart & { is_featured?: boolean; variants: SuggestedVariant[] };

/** What a player usually needs along with each kind of product, most useful first. */
const GOES_WITH: Record<string, string[]> = {
  "vot-cau-long": ["phu-kien", "qua-cau-long", "balo-tui-vot", "ao-quan-the-thao"],
  "giay-cau-long": ["ao-quan-the-thao", "balo-tui-vot", "qua-cau-long"],
  "qua-cau-long": ["phu-kien", "balo-tui-vot", "ao-quan-the-thao"],
  "ao-quan-the-thao": ["balo-tui-vot", "qua-cau-long", "phu-kien"],
  "phu-kien": ["qua-cau-long", "balo-tui-vot", "ao-quan-the-thao"],
  "balo-tui-vot": ["qua-cau-long", "phu-kien", "ao-quan-the-thao"],
};
const slug = (product: InCart) => product.category?.slug ?? "";
const sameBrand = (a: InCart, b: InCart) => !!a.brand && a.brand.slug === b.brand?.slug;
const available = <T extends Suggested>(products: T[], cart: InCart[]) =>
  products.filter(
    (p) => !isSoldOut(p) && !cart.some((item) => item.id === p.id),
  );

/** Add-ons for what is in the cart (one per kind), each with the item it goes with, and more products to look at. */
export function pickSuggestions<T extends Suggested>(products: T[], cart: InCart[]) {
  const free = available(products, cart);
  const ranked = free
    .flatMap((product) => {
      const matches = cart.flatMap((item) => {
        const rank = (GOES_WITH[slug(item)] ?? []).indexOf(slug(product));
        // Being the right kind of product counts more than being the same brand.
        return rank < 0 ? [] : [{ product, goesWith: item.name, score: -2 * rank + Number(sameBrand(product, item)) }];
      });
      return matches.length ? [matches.reduce((best, match) => (match.score >= best.score ? match : best))] : [];
    })
    .filter(({ product }) => !cart.some((item) => slug(item) === slug(product)))
    .sort((a, b) => b.score - a.score);
  const accessories = ranked
    .filter((a, i) => ranked.findIndex((b) => slug(b.product) === slug(a.product)) === i)
    .slice(0, 2);

  const interest = (p: T) => 2 * Number(cart.some((item) => sameBrand(p, item))) + Number(!!p.is_featured);
  const rest = free
    .filter((p) => !accessories.some(({ product }) => product === p))
    .sort((a, b) => interest(b) - interest(a));
  return { accessories, others: oneOfEachKind(rest) };
}

/** Whether a product is a racket string; accessories have no finer category than their name. */
export const isString = (p: InCart) => slug(p) === "phu-kien" && /^(dây )?cước /i.test(p.name.normalize("NFC"));

/** Strings that can go straight into the cart next to a racket, the racket's brand first. */
export function stringOptions<T extends Suggested>(products: T[], racket: InCart) {
  return available(products, [])
    .filter((p) => isString(p) && onlyVariant(p))
    .sort((a, b) => Number(sameBrand(b, racket)) - Number(sameBrand(a, racket)));
}

const STARTER_KIT = ["vot-cau-long", "giay-cau-long", "qua-cau-long", "phu-kien"];
/** Four cards: the best product of each kind a player needs, topped up with the next best ones. */
function oneOfEachKind<T extends Suggested>(ranked: T[]) {
  const kit = STARTER_KIT.flatMap((kind) => ranked.find((p) => slug(p) === kind) ?? []);
  return [...new Set([...kit, ...ranked])].slice(0, 4);
}
/** Suggestions for an empty cart, featured products first. */
export function starterPicks<T extends Suggested>(products: T[]) {
  return oneOfEachKind(available(products, []).sort((a, b) => Number(!!b.is_featured) - Number(!!a.is_featured)));
}

/** The variant to add straight from a card, or null when the customer has to choose one. */
export function onlyVariant<V extends SuggestedVariant>(product: { variants: V[] }): V | null {
  return product.variants.length === 1 ? product.variants[0] : null;
}

/** Stored as the second address line, so the shop and the shipper see it on the order. */
export const COURT = "Sân cầu lông";
type AddressBookEntry = {
  id: number;
  receiver_name: string;
  phone: string;
  line1: string;
  line2?: string | null;
  ward?: string | null;
  district?: string | null;
  city: string;
};
const joined = (...parts: (string | null | undefined)[]) => parts.filter(Boolean).join(", ");

/** A saved address as the form shows it. */
export function addressToForm(a: AddressBookEntry) {
  const court = a.line2 === COURT;
  return {
    customer_name: a.receiver_name,
    customer_phone: a.phone,
    court,
    line1: joined(a.line1, court ? null : a.line2),
    ward: joined(a.ward, a.district),
    city: a.city,
  };
}

/** The saved address the form still equals, or undefined once the customer has edited anything. */
export function savedAddress<A extends AddressBookEntry>(form: DeliveryForm, court: boolean, addresses: A[]) {
  return addresses.find((a) => {
    const saved = addressToForm(a);
    return (
      saved.court === court &&
      saved.line1 === form.line1.trim() &&
      saved.ward === form.ward.trim() &&
      saved.city === form.city.trim() &&
      saved.customer_name === form.customer_name.trim() &&
      normalizePhone(saved.customer_phone) === normalizePhone(form.customer_phone)
    );
  });
}

/** What the confirmation page says about money. Nothing is paid yet at that point, whatever the method. */
export function paymentWording(method: string) {
  return method === "cod"
    ? {
        status: "Thanh toán khi nhận hàng",
        next: "Đang chờ xác nhận",
        total: "Cần trả khi nhận",
        message: (total: string) => `Shop sẽ xác nhận đơn trước khi giao. Bạn chuẩn bị ${total} khi nhận hàng.`,
      }
    : {
        status: "Đang chờ thanh toán",
        next: "Sau khi nhận được tiền",
        total: "Cần thanh toán",
        message: (total: string) => `Đơn đang chờ thanh toán ${total}. Shop bắt đầu xử lý khi đã nhận được tiền.`,
      };
}
