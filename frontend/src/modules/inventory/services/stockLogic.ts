type Counted = { quantity: number; reserved_quantity: number; min_stock: number; variant: { is_active: boolean; product: { status: string } } };

export const sellable = (item: Counted) => item.quantity - item.reserved_quantity;

/** Same rule as the API and the dashboard warning: stopped products do not need restocking. */
export function stockState(item: Counted): { label: string; tone: "red" | "amber" | "green" | "grey"; low: boolean } {
  const left = sellable(item);
  if (!item.variant.is_active || !["active", "out_of_stock"].includes(item.variant.product.status)) return { label: "Ngừng bán", tone: "grey", low: false };
  if (left <= 0) return { label: "Hết hàng", tone: "red", low: true };
  return left <= item.min_stock ? { label: "Dưới ngưỡng", tone: "amber", low: true } : { label: "Đủ tồn", tone: "green", low: false };
}

export const MOVEMENTS: Record<string, string> = {
  import: "Nhập kho", export: "Xuất kho", adjust: "Điều chỉnh", reserve: "Giữ cho đơn", release: "Trả lại từ đơn", sale: "Bán ra", return: "Khách trả hàng", stocktake: "Kiểm kho",
};
export const signed = (quantity: number) => `${quantity > 0 ? "+" : quantity < 0 ? "−" : ""}${Math.abs(quantity).toLocaleString("vi-VN")}`;

export type ReceiptLine = { variant_id: number; name: string; detail: string; quantity: string };
export function receiptProblem(lines: ReceiptLine[]): string | null {
  if (!lines.length) return "Chọn ít nhất một sản phẩm để nhập.";
  const wrong = lines.find((line) => !(Number(line.quantity) >= 1 && Number(line.quantity) <= 10000));
  return wrong ? `Số lượng nhập của ${wrong.name} phải từ 1 đến 10.000.` : null;
}
