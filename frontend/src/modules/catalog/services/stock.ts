// What a customer can still buy. Same rule as the cart: stock minus what is kept for orders.

type Variant = { is_active?: boolean; inventory?: { quantity: number; reserved_quantity?: number } | null };

export function stockLeft(variant?: Variant | null) {
  if (!variant || variant.is_active === false) return 0;
  return Math.max(0, (variant.inventory?.quantity ?? 0) - (variant.inventory?.reserved_quantity ?? 0));
}

export const isSoldOut = (product: { variants?: Variant[] }) => !product.variants?.some((v) => stockLeft(v) > 0);

const CLOTHING = ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL"];

/** Sizes as on a shop label: S, M, L, XL for clothes, small to large for numbers. */
export function bySize(a: { name?: string | null }, b: { name?: string | null }) {
  const [first, second] = [a, b].map(({ name }) => CLOTHING.indexOf((name ?? "").trim().toUpperCase().replace("XXL", "2XL")));
  if (first >= 0 && second >= 0) return first - second;
  return (a.name ?? "").localeCompare(b.name ?? "", "vi", { numeric: true });
}
