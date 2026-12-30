import { isAxiosError } from "axios";
import { api } from "../../../services/api";
import type { CartItem } from "../../../types/index";
import type { Offer } from "./offerLogic";

export type LineIssue = "unavailable" | "out_of_stock" | "insufficient_stock";
import type { Selection, Service } from "../../badminton-utilities/services/shared";

export type CartLineData = CartItem & {
  stringing?: Service;
  line_total: number;
  previous_price: number | null;
  max_quantity: number;
  issue: LineIssue | null;
  issue_message: string | null;
};
export type Summary = {
  subtotal: number;
  discount: number;
  shipping_fee: number;
  total: number;
  free_shipping_from: number;
  free_shipping_remaining: number;
  item_count: number;
  has_issues: boolean;
};
export type CartData = { id: number | null; items: CartLineData[]; summary: Summary };
export type SavedAddress = {
  id: number;
  receiver_name: string;
  phone: string;
  line1: string;
  line2?: string | null;
  ward?: string | null;
  district?: string | null;
  city: string;
  is_default: boolean;
};
export type BankTransferInfo = {
  bank: string;
  account_number: string;
  account_name: string;
  amount: number;
  content: string;
  pay_before: string;
};
/** Amounts are decimal strings, as the API stores them. */
export type PlacedOrder = {
  id: number;
  code: string;
  customer_name: string;
  customer_phone: string;
  shipping_address: Record<string, unknown> | null;
  payment_method: string;
  subtotal: string;
  discount_amount: string;
  shipping_fee: string;
  total: string;
  coupon_code: string | null;
  placed_at: string;
  items: { id: number; stringing?: Service; variant_id: number; product_name: string; variant_name: string | null; quantity: number; line_total: string }[];
  bank_transfer?: BankTransferInfo | null;
};
export type CheckoutPreview = {
  cart: CartData;
  coupon: { code: string; valid: boolean; message: string } | null;
  offers: Offer[];
  contact: { name: string; email: string; phone: string | null };
  addresses: SavedAddress[];
  payment_methods: { id: "cod" | "bank_transfer" | "stripe"; available: boolean; reason: string | null }[];
};

async function cartRequest(method: "get" | "post" | "patch" | "delete", url: string, data?: unknown) {
  const response = await api.request<{ data: CartData; cart_token: string | null }>({ method, url, data });
  if (response.data.cart_token) localStorage.setItem("cart_token", response.data.cart_token);
  // The header badge listens for this event.
  if (method !== "get") window.dispatchEvent(new Event("shop-cart-change"));
  return response.data.data;
}

export const fetchCart = () => cartRequest("get", "/cart");
export const addToCart = (variant_id: number, quantity: number, stringing?: Selection) =>
  cartRequest("post", "/cart/items", { variant_id, quantity, stringing });
export const setQuantity = (id: number, quantity: number) =>
  cartRequest("patch", `/cart/items/${id}`, { quantity });
/** Makes sure the cart holds at least this many, so buying right after "add to cart" does not double the quantity. */
export async function buyNow(variantId: number, quantity: number) {
  const cart = await fetchCart();
  const line = cart.items.find((item) => item.variant_id === variantId);
  if (!line) return addToCart(variantId, quantity);
  return line.quantity < quantity ? setQuantity(line.id, quantity) : cart;
}
export const removeLine = (id: number) => cartRequest("delete", `/cart/items/${id}`);
export const clearCart = () => cartRequest("delete", "/cart");

/** Leave out the variants to price the whole cart. */
export async function fetchCheckout(coupon_code?: string, variantIds?: number[]) {
  const query = new URLSearchParams();
  if (coupon_code) query.set("coupon_code", coupon_code);
  variantIds?.forEach((id) => query.append("variant_ids[]", String(id)));
  return (await api.get<{ data: CheckoutPreview }>(`/checkout${query.size ? `?${query}` : ""}`)).data.data;
}

export async function placeOrder(payload: Record<string, unknown>, idempotencyKey: string) {
  const response = await api.post<{ data: PlacedOrder }>("/checkout", payload, {
    headers: { "Idempotency-Key": idempotencyKey },
  });
  window.dispatchEvent(new Event("shop-cart-change"));
  return response.data.data;
}

export function newIdempotencyKey() {
  // crypto.randomUUID is missing when the site is opened over plain http on a phone.
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
}

export type ApiProblem = {
  status: number | null;
  code?: string;
  message: string;
  errors?: Record<string, string[]>;
};
export function toProblem(error: unknown): ApiProblem {
  const response = isAxiosError(error) ? error.response : undefined;
  if (!response) return { status: null, message: "Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại." };
  if (response.status === 401)
    return { status: 401, message: "Phiên đăng nhập đã hết hạn. Đăng nhập lại để tiếp tục." };
  if (response.status === 429) return { status: 429, message: "Bạn thao tác quá nhanh. Đợi một phút rồi thử lại." };
  if (response.status >= 500) return { status: response.status, message: "Máy chủ đang gặp lỗi. Thử lại sau ít phút." };
  const { code, message, errors } = response.data || {};
  return { status: response.status, code, errors, message: message || "Chưa thực hiện được. Vui lòng thử lại." };
}
