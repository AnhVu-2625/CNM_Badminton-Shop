// The bill of a counter sale. No browser or React imports here, so tests can load it directly.

export type CounterProduct = {
  variant_id: number;
  sku: string;
  name: string;
  variant: string | null;
  thumbnail: string | null;
  category: string | null;
  price: number;
  available: number;
};
export type BillLine = { product: CounterProduct; quantity: number };

export type CounterMethod = "pos_cash" | "pos_transfer";
export const COUNTER_METHODS: [CounterMethod, string][] = [
  ["pos_cash", "Tiền mặt"],
  ["pos_transfer", "Chuyển khoản"],
];

/** Same limit per line as the API. */
const MAX_PER_LINE = 99;
export const lineLimit = (product: CounterProduct) => Math.min(product.available, MAX_PER_LINE);

/** Sets how many of a product are on the bill, never above the stock. 0 removes the line. */
export function setLine(bill: BillLine[], product: CounterProduct, quantity: number): BillLine[] {
  const next = Math.min(Math.floor(quantity) || 0, lineLimit(product));
  if (next <= 0) return bill.filter((line) => line.product.variant_id !== product.variant_id);
  return bill.some((line) => line.product.variant_id === product.variant_id)
    ? bill.map((line) => (line.product.variant_id === product.variant_id ? { product, quantity: next } : line))
    : [...bill, { product, quantity: next }];
}
export const quantityOf = (bill: BillLine[], id: number) =>
  bill.find((line) => line.product.variant_id === id)?.quantity ?? 0;

/** After a refusal: takes over new prices and stock, and says which lines had to change. */
export function refreshBill(bill: BillLine[], fresh: CounterProduct[]): { bill: BillLine[]; changed: string[] } {
  const changed: string[] = [];
  const next = bill.flatMap((line) => {
    const product = fresh.find((item) => item.variant_id === line.product.variant_id);
    if (!product) return [line];
    const quantity = Math.min(line.quantity, lineLimit(product));
    if (quantity < line.quantity || product.price !== line.product.price) changed.push(product.name);
    return quantity > 0 ? [{ product, quantity }] : [];
  });
  return { bill: next, changed };
}

/** For showing only: the API computes the amount again and refuses a different one. */
export const billTotal = (bill: BillLine[]) => bill.reduce((sum, line) => sum + line.product.price * line.quantity, 0);

/** "1.200.000" or "1200000" → 1200000 */
export const parseMoney = (text: string) => Number(text.replace(/\D/g, "")) || 0;

/** Amounts a customer is likely to hand over: exact, then rounded up to common notes. */
export function cashSuggestions(total: number): number[] {
  if (total <= 0) return [];
  const amounts = [total, ...[50_000, 100_000, 500_000].map((note) => Math.ceil(total / note) * note)];
  return [...new Set(amounts)].sort((a, b) => a - b);
}
