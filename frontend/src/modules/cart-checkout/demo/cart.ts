import { demoSession } from "../../authentication/demo/session";
import { catalog } from "../../catalog/demo/catalog";
import type { CartData, CartLineData } from "../services/cartApi";
import { MAX_PER_LINE, totals } from "../services/cartLogic";

type Line = { id: number; variant_id: number; quantity: number };
const guestKey = "badminton-demo-cart";
export function cartKey() {
  const session = demoSession();
  return session ? `${guestKey}-user-${session.user.id}` : guestKey;
}
export function readCart(key = cartKey()): Line[] {
  try {
    return JSON.parse(localStorage.getItem(key) || "[]");
  } catch {
    return [];
  }
}
export function saveCart(lines: Line[], key = cartKey()) {
  localStorage.setItem(key, JSON.stringify(lines));
}
export function nextId(rows: { id: number }[]) {
  return Math.max(0, ...rows.map((row) => row.id)) + 1;
}

/** Same shape as the Laravel cart. Demo stock is kept per product, so its variants share it. */
export function demoCart(discount: (subtotal: number) => number = () => 0, variantIds?: number[]): CartData {
  const lines = readCart();
  const products = catalog();
  const productOf = (line: Line) => products.find((p) => p.variants.some((v) => v.id === line.variant_id));
  const chosen = lines.filter((line) => !variantIds || variantIds.includes(line.variant_id));
  const items = chosen.flatMap((line): CartLineData[] => {
    const product = productOf(line);
    const variant = product?.variants.find((v) => v.id === line.variant_id);
    if (!product || !variant) return [];
    const inOtherLines = lines
      .filter((other) => other.id !== line.id && productOf(other)?.id === product.id)
      .reduce((sum, other) => sum + other.quantity, 0);
    const available = Math.max(0, (variant.inventory?.quantity || 0) - inOtherLines);
    const issue = available === 0 ? "out_of_stock" : line.quantity > available ? "insufficient_stock" : null;
    return [
      {
        ...line,
        unit_price: variant.price,
        line_total: variant.price * line.quantity,
        previous_price: null,
        max_quantity: Math.min(available, MAX_PER_LINE),
        issue,
        issue_message: issue && (available ? `Chỉ còn ${available} sản phẩm trong kho.` : "Sản phẩm đã hết hàng."),
        variant: { ...variant, product },
      },
    ];
  });
  const subtotal = items.filter((i) => i.issue !== "out_of_stock").reduce((sum, i) => sum + i.line_total, 0);
  return {
    id: 1,
    items,
    summary: {
      ...totals(subtotal, discount(subtotal)),
      item_count: items.reduce((sum, i) => sum + i.quantity, 0),
      has_issues: items.some((i) => i.issue !== null),
    },
  };
}

/** Called by the demo login after the session has been created. */
export function mergeGuestCart() {
  if (!demoSession()) return;
  const lines = readCart();
  for (const item of readCart(guestKey)) {
    const existing = lines.find((l) => l.variant_id === item.variant_id);
    if (existing) existing.quantity = Math.min(MAX_PER_LINE, existing.quantity + item.quantity);
    else lines.push({ ...item, id: nextId(lines) });
  }
  saveCart(lines);
  localStorage.removeItem(guestKey);
}
