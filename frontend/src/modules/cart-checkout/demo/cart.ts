import { demoSession } from "../../authentication/demo/session";
import { catalog } from "../../catalog/demo/catalog";
export type Line = { id: number; variant_id: number; quantity: number };
export function cartKey() {
  return demoSession()
    ? "badminton-demo-cart-user-" + demoSession()!.user.id
    : "badminton-demo-cart";
}
export function readCart(): Line[] {
  try {
    return JSON.parse(localStorage.getItem(cartKey()) || "[]");
  } catch {
    return [];
  }
}
export function cartPayload() {
  return {
    data: {
      id: 1,
      items: readCart().flatMap((line) => {
        const product = catalog().find((p) =>
          p.variants.some((v) => v.id === line.variant_id),
        );
        const variant = product?.variants.find((v) => v.id === line.variant_id);
        return product && variant
          ? [
              {
                ...line,
                unit_price: variant.price,
                variant: { ...variant, product },
              },
            ]
          : [];
      }),
    },
    cart_token: "demo-cart",
  };
}
export function mergeGuestCart() {
  const session = demoSession();
  if (!session) return;
  const guest: Line[] = JSON.parse(
    localStorage.getItem("badminton-demo-cart") || "[]",
  );
  if (!guest.length) return;
  const lines = readCart();
  for (const item of guest) {
    const existing = lines.find((l) => l.variant_id === item.variant_id);
    if (existing) existing.quantity += item.quantity;
    else
      lines.push({ ...item, id: Math.max(0, ...lines.map((l) => l.id)) + 1 });
  }
  localStorage.setItem(cartKey(), JSON.stringify(lines));
  localStorage.removeItem("badminton-demo-cart");
}
