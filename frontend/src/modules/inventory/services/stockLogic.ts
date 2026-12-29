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

export const REASONS = ["Đếm lại kho", "Đã bán trực tiếp, chưa lập đơn", "Hàng hỏng hoặc mất", "Trả nhà cung cấp", "Nhập nhầm số lượng"];
/** Why a counted quantity cannot be saved, or null. */
export function countProblem(counted: string, reserved: number): string | null {
  if (!/^\d{1,5}$/.test(counted)) return "Nhập số lượng thực tế, từ 0 đến 99.999.";
  return Number(counted) < reserved ? `Đang giữ ${reserved} sản phẩm cho đơn hàng, không thể sửa xuống thấp hơn.` : null;
}

export type ReceiptLine = { variant_id: number; name: string; quantity: string };
export function receiptProblem(lines: ReceiptLine[]): string | null {
  if (!lines.length) return "Nhập số lượng cho ít nhất một size hoặc phân loại.";
  if (lines.length > 50) return "Mỗi phiếu nhập tối đa 50 phân loại.";
  const wrong = lines.find((line) => !(Number(line.quantity) >= 1 && Number(line.quantity) <= 10000));
  return wrong ? `Số lượng nhập của ${wrong.name} phải từ 1 đến 10.000.` : null;
}
