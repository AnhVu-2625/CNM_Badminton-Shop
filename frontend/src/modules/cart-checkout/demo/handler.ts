import type { DemoHandler } from "../../../shared/api/demoTypes";
import { managementKey, readManagement } from "../../../shared/demo/store";
import { demoSession } from "../../authentication/demo/session";
import { cartKey, cartPayload, readCart } from "../../cart-checkout/demo/cart";
import { catalog } from "../../catalog/demo/catalog";

export const handler: DemoHandler = async ({
  path,
  method,
  body,
  response,
  fail,
}) => {
  if (method === "get" && path === "/cart") return response(cartPayload());
  if (path === "/cart/items" && method === "post") {
    const variant = catalog()
      .flatMap((p) => p.variants)
      .find((v) => v.id === Number(body.variant_id));
    if (!variant) return fail("Phiên bản không tồn tại.");
    const lines = readCart(),
      line = lines.find((l) => l.variant_id === variant.id),
      quantity = Number(body.quantity || 1);
    const product = catalog().find((p) =>
      p.variants.some((v) => v.id === variant.id),
    )!;
    const inCart = lines
      .filter((l) => product.variants.some((v) => v.id === l.variant_id))
      .reduce((s, l) => s + l.quantity, 0);
    if (
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      inCart + quantity > (variant.inventory?.quantity || 0)
    )
      return fail("Số lượng không được vượt tồn kho hiện tại.");
    if (line) line.quantity += quantity;
    else
      lines.push({
        id: Math.max(0, ...lines.map((l) => l.id)) + 1,
        variant_id: variant.id,
        quantity,
      });
    localStorage.setItem(cartKey(), JSON.stringify(lines));
    return response(cartPayload());
  }
  if (path.startsWith("/cart/items/") && ["patch", "delete"].includes(method)) {
    const id = Number(path.split("/").pop()),
      lines = readCart();
    if (method === "patch") {
      const quantity = Number(body.quantity),
        line = lines.find((l) => l.id === id),
        product = catalog().find((p) =>
          p.variants.some((v) => v.id === line?.variant_id),
        );
      const other = lines
        .filter(
          (l) =>
            l.id !== id && product?.variants.some((v) => v.id === l.variant_id),
        )
        .reduce((s, l) => s + l.quantity, 0);
      if (
        !Number.isInteger(quantity) ||
        quantity < 1 ||
        quantity + other > (product?.variants[0]?.inventory?.quantity || 0)
      )
        return fail("Số lượng không hợp lệ hoặc vượt tồn kho.");
      if (line) line.quantity = quantity;
    }
    localStorage.setItem(
      cartKey(),
      JSON.stringify(
        method === "delete" ? lines.filter((l) => l.id !== id) : lines,
      ),
    );
    return response(cartPayload());
  }
  if (path === "/checkout" && method === "post") {
    const session = demoSession();
    if (!session) return fail("Vui lòng đăng nhập để đặt hàng.", 401);
    if (!session.user.roles.includes("CUSTOMER"))
      return fail("Chỉ khách hàng được đặt hàng.", 403);
    if (body.payment_method !== "cod")
      return fail(
        "Bản dữ liệu mẫu hỗ trợ đặt đơn COD. Stripe cần cấu hình tích hợp thật, chưa thu tiền trong chế độ này.",
      );
    if (
      !body.customer_name?.trim() ||
      !body.customer_phone?.trim() ||
      !body.shipping_address?.line1?.trim() ||
      !body.shipping_address?.city?.trim()
    )
      return fail("Vui lòng nhập đầy đủ thông tin nhận hàng.");
    const lines = readCart();
    if (!lines.length) return fail("Giỏ hàng trống.");
    const state = readManagement();
    const items: {
      product_id: number;
      variant_id: number;
      product_name: string;
      quantity: number;
      unit_price: number;
    }[] = [];
    const quantities = new Map<number, number>();
    for (const line of lines) {
      const p = catalog().find((p) =>
        p.variants.some((v) => v.id === line.variant_id),
      );
      if (!p || !Number.isInteger(line.quantity) || line.quantity < 1)
        return fail("Sản phẩm trong giỏ không còn hợp lệ.");
      const qty = (quantities.get(p.id) || 0) + line.quantity;
      quantities.set(p.id, qty);
      if (qty > (p.variants[0]?.inventory?.quantity || 0))
        return fail("Sản phẩm " + p.name + " không đủ tồn kho.");
      items.push({
        product_id: p.id,
        variant_id: line.variant_id,
        product_name: p.name,
        quantity: line.quantity,
        unit_price: p.base_price,
      });
    }
    const subtotal = items.reduce((s, i) => s + i.quantity * i.unit_price, 0),
      shipping = subtotal >= 1000000 ? 0 : 30000;
    const coupon = body.coupon_code
      ? state.coupons.find(
          (c) =>
            c.code === body.coupon_code && c.active && subtotal >= c.minimum,
        )
      : undefined;
    if (body.coupon_code && !coupon)
      return fail("Mã giảm giá không hợp lệ hoặc chưa đủ điều kiện.");
    const discount = coupon ? Math.round((subtotal * coupon.percent) / 100) : 0;
    const id = Math.max(0, ...state.orders.map((o) => o.id)) + 1;
    const order = {
      id,
      code: "BS-" + Date.now().toString().slice(-8),
      customer: body.customer_name.trim(),
      phone: body.customer_phone.trim(),
      total: subtotal + shipping - discount,
      status: "pending",
      paid: false,
      method: "COD",
      date: new Date().toLocaleDateString("en-CA"),
      employeeId: 2,
      stringing: false,
      userId: session.user.id,
      subtotal,
      shippingFee: shipping,
      discount,
      address: body.shipping_address,
      items,
    };
    for (const [pid, qty] of quantities) {
      state.products.find((p) => p.id === pid)!.stock -= qty;
    }
    state.orders.unshift(order);
    state.logs.unshift({
      id: Math.max(0, ...state.logs.map((l) => l.id)) + 1,
      text: "Đơn hàng mới " + order.code + "; đã trừ kho.",
      actor: session.user.name,
      date: new Date().toISOString(),
    });
    localStorage.setItem(managementKey, JSON.stringify(state));
    localStorage.removeItem(cartKey());
    window.dispatchEvent(new Event("shop-cart-change"));
    return response({
      data: {
        ...order,
        customer_name: order.customer,
        payment_method: "cod",
        payment_status: "unpaid",
      },
      message: "Đặt hàng thành công.",
    });
  }
  return undefined;
};
