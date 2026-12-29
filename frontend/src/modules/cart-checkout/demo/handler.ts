import type { DemoHandler } from "../../../shared/api/demoTypes";
import { managementKey, readManagement } from "../../../shared/demo/store";
import { money } from "../../../shared/ui/format";
import { demoSession } from "../../authentication/demo/session";
import type { SavedAddress } from "../services/cartApi";
import { couponRefusal, normalizePhone, validateDelivery } from "../services/cartLogic";
import type { Offer } from "../services/offerLogic";
import { demoCart, nextId, readCart, saveCart } from "./cart";

/** Same rule as the "Chào khách mới" promotion in the database. */
const NEW_CUSTOMER_CODES = ["BADMINTON10"];

const addressKey = (session: Session) => `badminton-demo-addresses-user-${session.user.id}`;

function findCoupon(code: string, subtotal: number, userId: number) {
  const state = readManagement();
  const coupon = state.coupons.find((c) => c.code === code.trim().toUpperCase());
  if (!coupon) return { error: "Mã giảm giá không tồn tại." };
  if (!coupon.active) return { error: "Mã giảm giá đang tạm dừng." };
  const refusal = couponRefusal(
    coupon.code,
    NEW_CUSTOMER_CODES.includes(coupon.code),
    state.orders.filter((o) => o.userId === userId),
  );
  if (refusal) return { error: refusal };
  if (subtotal < coupon.minimum) return { error: `Mã áp dụng cho đơn từ ${money(coupon.minimum)}.` };
  return { code: coupon.code, discount: Math.round((subtotal * coupon.percent) / 100) };
}

/** The sample data has no golden hours, only codes with a minimum. */
function demoOffers(subtotal: number, userId: number): Offer[] {
  return readManagement()
    .coupons.filter((c) => !findCoupon(c.code, Infinity, userId).error)
    .map((c): Offer => {
      const missing = Math.max(0, c.minimum - subtotal);
      return {
        code: c.code,
        name: "Ưu đãi của shop",
        state: missing ? "locked" : "ready",
        percent: c.percent,
        discount: Math.round((Math.max(subtotal, c.minimum) * c.percent) / 100),
        min_order: c.minimum,
        missing,
        golden_hour: null,
      };
    })
    .sort((a, b) => a.missing - b.missing || b.discount - a.discount);
}

type Request = Parameters<DemoHandler>[0];
type Session = NonNullable<ReturnType<typeof demoSession>>;

export const handler: DemoHandler = async (request) => {
  const { path, method, fail } = request;
  const isCart = path === "/cart" || path.startsWith("/cart/items");
  if (!isCart && path !== "/checkout") return undefined;

  const session = demoSession();
  const isCustomer = !!session?.user.roles.includes("CUSTOMER");
  if (isCart) {
    if (session && !isCustomer && method !== "get")
      return fail("Tài khoản quản trị không dùng giỏ hàng. Vui lòng đăng nhập tài khoản khách hàng.", 403);
    return handleCart(request);
  }
  if (!session) return fail("Vui lòng đăng nhập để đặt hàng.", 401);
  if (!isCustomer) return fail("Chỉ khách hàng được đặt hàng.", 403);
  return handleCheckout(request, session);
};

function handleCart({ path, method, body, response, fail }: Request) {
  const cartResponse = () => response({ data: demoCart(), cart_token: null });
  if (path === "/cart") {
    if (method === "delete") saveCart([]);
    return cartResponse();
  }
  const before = readCart();
  const id = Number(path.split("/")[3]);
  if (method === "delete") {
    saveCart(before.filter((line) => line.id !== id));
    return cartResponse();
  }
  const lines = before.map((line) => ({ ...line }));
  let line = lines.find((l) => (method === "post" ? l.variant_id === Number(body.variant_id) : l.id === id));
  if (!line) {
    if (method === "patch") return fail("Sản phẩm không còn trong giỏ hàng.", 404);
    line = { id: nextId(lines), variant_id: Number(body.variant_id), quantity: 0 };
    lines.push(line);
  }
  const quantity = Number(body.quantity ?? 1);
  if (!Number.isInteger(quantity) || quantity < 1) return fail("Số lượng phải là số nguyên từ 1 đến 99.");
  line.quantity = method === "post" ? line.quantity + quantity : quantity;
  saveCart(lines);
  const saved = demoCart().items.find((item) => item.id === line.id);
  if (!saved || saved.quantity > saved.max_quantity) {
    saveCart(before);
    return fail(saved ? `Chỉ còn ${saved.max_quantity} sản phẩm có thể đặt.` : "Sản phẩm này đã ngừng bán.");
  }
  return cartResponse();
}

function handleCheckout(request: Request, session: Session) {
  const { method, params, body } = request;
  const addresses: SavedAddress[] = JSON.parse(localStorage.getItem(addressKey(session)) || "[]");
  const code = String((method === "get" ? params.get("coupon_code") : body.coupon_code) || "");
  const ids: number[] = method === "get" ? params.getAll("variant_ids[]").map(Number) : (body.variant_ids ?? []);
  const chosen = ids.length ? ids : undefined;
  const coupon = code ? findCoupon(code, demoCart(undefined, chosen).summary.subtotal, session.user.id) : null;
  const cart = demoCart(() => coupon?.discount || 0, chosen);

  return method === "get"
    ? preview(request, session, { cart, coupon, code, addresses })
    : placeOrder(request, session, { cart, coupon, code, addresses });
}

type Checkout = {
  cart: ReturnType<typeof demoCart>;
  coupon: ReturnType<typeof findCoupon> | null;
  /** The code as typed. */
  code: string;
  addresses: SavedAddress[];
};

function preview({ response }: Request, session: Session, { cart, coupon, code, addresses }: Checkout) {
  return response({
    data: {
      cart,
      coupon: coupon && {
        code: coupon.code || code,
        valid: !coupon.error,
        message: coupon.error || "Đã áp dụng mã giảm giá.",
      },
      offers: demoOffers(cart.summary.subtotal, session.user.id),
      contact: { name: session.user.name, email: session.user.email, phone: session.user.phone || null },
      addresses,
      payment_methods: [
        { id: "cod", available: true, reason: null },
        { id: "bank_transfer", available: false, reason: "Bản dữ liệu mẫu chỉ hỗ trợ thanh toán khi nhận hàng." },
        { id: "stripe", available: false, reason: "Bản dữ liệu mẫu chỉ hỗ trợ thanh toán khi nhận hàng." },
      ],
    },
  });
}

/** The saved address that was picked, or the typed one (kept in the address book when asked). Text means it was refused. */
function deliveryAddress({ body }: Request, session: Session, addresses: SavedAddress[]): SavedAddress | string {
  const saved = addresses.find((a) => a.id === body.address_id);
  if (saved) return saved;
  const form = {
    customer_name: body.customer_name || "",
    customer_phone: body.customer_phone || "",
    customer_email: "",
    line1: body.shipping_address?.line1 || "",
    ward: body.shipping_address?.ward || "",
    city: body.shipping_address?.city || "",
  };
  const problem = Object.values(validateDelivery(form, false))[0];
  if (problem) return problem;
  const address = {
    id: nextId(addresses),
    receiver_name: form.customer_name,
    phone: normalizePhone(form.customer_phone),
    line1: form.line1,
    line2: body.shipping_address?.line2 || null,
    ward: form.ward,
    city: form.city,
    is_default: !addresses.length,
  };
  if (body.save_address) localStorage.setItem(addressKey(session), JSON.stringify([...addresses, address]));
  return address;
}

function placeOrder(request: Request, session: Session, { cart, coupon, addresses }: Checkout) {
  const { body, response, fail } = request;
  if (!cart.items.length) return fail("Giỏ hàng trống.");
  if (cart.summary.has_issues) return fail("Một số sản phẩm không đủ hàng. Vui lòng xem lại giỏ hàng.", 409);
  if (coupon?.error) return fail(coupon.error);
  if (body.payment_method !== "cod") return fail("Bản dữ liệu mẫu chỉ hỗ trợ thanh toán khi nhận hàng.");
  const address = deliveryAddress(request, session, addresses);
  if (typeof address === "string") return fail(address);

  const state = readManagement();
  const { summary } = cart;
  const order = {
    id: nextId(state.orders),
    code: "BS-" + Date.now().toString().slice(-8),
    customer: address.receiver_name,
    phone: address.phone,
    total: summary.total,
    status: "pending",
    paid: false,
    method: "COD",
    date: new Date().toLocaleDateString("en-CA"),
    employeeId: 2,
    stringing: false,
    userId: session.user.id,
    subtotal: summary.subtotal,
    shippingFee: summary.shipping_fee,
    discount: summary.discount,
    coupon: coupon?.code,
    address,
    items: cart.items.map((line) => ({
      product_id: line.variant.product.id,
      variant_id: line.variant_id,
      product_name: line.variant.product.name,
      quantity: line.quantity,
      unit_price: line.unit_price,
    })),
  };
  for (const item of order.items) state.products.find((p) => p.id === item.product_id)!.stock -= item.quantity;
  state.orders.unshift(order);
  state.logs.unshift({
    id: nextId(state.logs),
    text: `Đơn hàng mới ${order.code}; đã trừ kho.`,
    actor: session.user.name,
    date: new Date().toISOString(),
  });
  localStorage.setItem(managementKey, JSON.stringify(state));
  saveCart(readCart().filter((line) => !cart.items.some((ordered) => ordered.id === line.id)));
  return response({
    data: {
      id: order.id,
      code: order.code,
      customer_name: order.customer,
      customer_phone: order.phone,
      shipping_address: address,
      payment_method: "cod",
      payment_status: "unpaid",
      subtotal: order.subtotal,
      discount_amount: order.discount,
      shipping_fee: order.shippingFee,
      total: order.total,
      coupon_code: order.coupon ?? null,
      placed_at: new Date().toISOString(),
      items: cart.items.map((line) => ({
        variant_id: line.variant_id,
        product_name: line.variant.product.name,
        variant_name: line.variant.name,
        quantity: line.quantity,
        line_total: line.line_total,
      })),
    },
    message: "Đặt hàng thành công.",
  });
}
