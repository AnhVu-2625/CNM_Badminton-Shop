// Dates, numbers and labels for reports. No browser or React imports here, so tests can load it directly.

export type Range = { from: string; to: string };
export type ExportType = "revenue" | "orders" | "products" | "stock";

/** Today in the shop, whatever the device is set to. */
export const shopToday = (now = new Date()) => now.toLocaleDateString("en-CA", { timeZone: "Asia/Ho_Chi_Minh" });

const shift = (date: string, days: number) => {
  const day = new Date(`${date}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() + days);
  return day.toISOString().slice(0, 10);
};

export function presets(today: string): { label: string; range: Range }[] {
  const monthStart = `${today.slice(0, 7)}-01`;
  const quarter = Math.ceil(Number(today.slice(5, 7)) / 3);
  const lastMonthEnd = shift(monthStart, -1);
  return [
    { label: `Quý ${quarter}/${today.slice(0, 4)}`, range: { from: `${today.slice(0, 5)}${String(quarter * 3 - 2).padStart(2, "0")}-01`, to: today } },
    { label: "Hôm nay", range: { from: today, to: today } },
    { label: "7 ngày", range: { from: shift(today, -6), to: today } },
    { label: "30 ngày", range: { from: shift(today, -29), to: today } },
    { label: "Tháng này", range: { from: monthStart, to: today } },
    { label: "Tháng trước", range: { from: `${lastMonthEnd.slice(0, 7)}-01`, to: lastMonthEnd } },
    { label: "Năm nay", range: { from: `${today.slice(0, 4)}-01-01`, to: today } },
  ];
}

const MAX_DAYS = 366;
/** Same rules as the API, so a wrong range is explained before anything is sent. */
export function rangeProblem({ from, to }: Range): string | null {
  if (!from || !to) return "Chọn đủ ngày bắt đầu và ngày kết thúc.";
  if (from > to) return "Ngày kết thúc phải từ ngày bắt đầu trở đi.";
  const days = (Date.parse(to) - Date.parse(from)) / 86_400_000 + 1;
  return days > MAX_DAYS ? `Mỗi lần xem tối đa ${MAX_DAYS} ngày.` : null;
}

/** "2026-12-21" → "21/12/2026", "2026-12" → "12/2026" */
export const longDate = (date: string) => date.split("-").reverse().join("/");
/** Axis label: "21/12" for a day, "12/26" for a month. */
export const shortDate = (date: string) => {
  const [year, month, day] = date.split("-");
  return day ? `${day}/${month}` : `${month}/${year.slice(2)}`;
};

/** 4 690 000 → "4,7 tr". For the axis only; exact amounts are in the tooltip and the table. */
export function shortMoney(amount: number) {
  const [size, unit] = amount >= 1e9 ? [1e9, " tỷ"] : amount >= 1e6 ? [1e6, " tr"] : amount >= 1e3 ? [1e3, " k"] : [1, ""];
  return (amount / size).toLocaleString("vi-VN", { maximumFractionDigits: 1 }) + unit;
}

/** Round axis top (1, 2, 5 × 10ⁿ) at or above the highest value. */
export function axisTop(max: number) {
  if (max <= 0) return 0;
  const power = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 5, 10].map((step) => step * power).find((top) => top >= max)!;
}

/** Axis top for order counts: even, so the middle line is a whole number too. */
export const countTop = (max: number) => 2 * Math.ceil(max / 2);

/** Points of a line that fills a width × height box; a single value becomes a flat line. */
export function linePoints(values: number[], width: number, height: number): [number, number][] {
  const all = values.length === 1 ? [values[0], values[0]] : values;
  const max = Math.max(...all) || 1;
  return all.map((value, i) => [(i / (all.length - 1)) * width, height - (value / max) * height]);
}

/** Growth in percent, or null when there is nothing to compare with. */
export const change = (now: number, before: number) => (before > 0 ? ((now - before) / before) * 100 : null);
const oneDecimal = (n: number) => n.toLocaleString("vi-VN", { maximumFractionDigits: 1 });
/** 14.2 → "+14,2%" */
export const signedPercent = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${oneDecimal(Math.abs(n))}%`;
export const percent = (part: number, whole: number) => `${whole ? Math.round((part / whole) * 100) : 0}%`;

/** Shade of a heat map cell: 0 is empty, 3 is the busiest third. */
export const heat = (count: number, most: number) => (most ? Math.ceil((count / most) * 3) : 0);

export type LeaderGroup = "all" | "gear" | "other";
/** The API sends the first four of each group, ranked by money, which always include the first four overall. */
export const leadersOf = <T extends { group: string }>(leaders: T[], group: LeaderGroup) =>
  leaders.filter((leader) => group === "all" || leader.group === group).slice(0, 4);

const UNITS: Record<string, string> = { "vot-cau-long": "cây", "giay-cau-long": "đôi", "qua-cau-long": "ống" };
export const unitOf = (category: string | null) => UNITS[category ?? ""] ?? "cái";

/** A product with several sizes can run out of one while the total still looks fine. */
export function stockBadge(stock: { sellable: number; variants: number; low: number } | null) {
  if (!stock) return { text: "Ngừng bán", low: false };
  if (stock.sellable <= 0) return { text: "Hết hàng", low: true };
  if (stock.low === stock.variants) return { text: `Sắp hết (${stock.sellable})`, low: true };
  return stock.low ? { text: `${stock.low} loại sắp hết`, low: true } : { text: `Còn ${stock.sellable}`, low: false };
}

export const PAYMENT_SHORT: Record<string, string> = {
  cod: "COD", bank_transfer: "Chuyển khoản", stripe: "Thẻ", pos_cash: "Tiền mặt", pos_transfer: "CK tại quầy",
};

/** Shows at most `room` labels, evenly spaced. */
export const labelStep = (count: number, room: number) => Math.max(1, Math.ceil(count / room));

export const EXPORTS: Record<ExportType, { label: string; file: string }> = {
  revenue: { label: "Đơn tính vào doanh thu", file: "doanh-thu" },
  orders: { label: "Mọi đơn đặt trong kỳ", file: "don-hang" },
  products: { label: "Sản phẩm bán chạy", file: "ban-chay" },
  stock: { label: "Tồn kho", file: "ton-kho" },
};
export const exportName = (type: ExportType, { from, to }: Range) => `${EXPORTS[type].file}_${from}_${to}.csv`;

// ---- Operations dashboard ----

/** "Astrox 88D x2 và 3 sản phẩm khác" */
export function itemsText(items: { product_name: string; quantity: number }[]) {
  if (!items.length) return "Không có sản phẩm";
  const [first, ...rest] = items;
  const others = rest.reduce((sum, item) => sum + item.quantity, 0);
  return `${first.product_name}${first.quantity > 1 ? ` x${first.quantity}` : ""}${others ? ` và ${others} sản phẩm khác` : ""}`;
}

/** Checkout stores "Sân cầu lông" in line2 when the customer chose delivery to a court. */
export function deliveryText(address: Record<string, unknown> | null) {
  const area = address?.district || address?.ward || address?.city;
  if (address?.line2 === "Sân cầu lông") return `Giao tại sân ${address.line1 ?? ""}`.trim();
  return area ? `Giao tới ${area}` : "";
}

/** How long ago, in the largest useful unit. A device clock running behind never gives a negative time. */
export function waitText(since: string, now = Date.now()) {
  const minutes = Math.max(0, Math.floor((now - Date.parse(since)) / 60_000));
  if (minutes < 60) return `${Math.max(1, minutes)} phút`;
  return minutes < 1440 ? `${Math.floor(minutes / 60)} giờ` : `${Math.floor(minutes / 1440)} ngày`;
}

/** The hour for today, the day for anything older. */
export function clock(at: string, now = new Date()) {
  const date = new Date(at);
  return shopToday(date) === shopToday(now)
    ? date.toLocaleTimeString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit" })
    : shortDate(shopToday(date));
}

const ORDER_WORDS: Record<string, string> = {
  placed: "đặt đơn", confirmed: "đã duyệt đơn", shipping: "đã gửi hàng cho đơn", completed: "đã hoàn thành đơn", cancelled: "đã hủy đơn",
  cancel_requested: "yêu cầu hủy đơn", cancel_rejected: "đã từ chối hủy đơn", assigned: "đã cập nhật phân công đơn",
  payment_received: "đã xác nhận nhận tiền đơn", refunded: "đã hoàn tiền đơn", sold_at_counter: "đã bán tại quầy đơn",
};
const STOCK_WORDS: Record<string, string> = { import: "đã nhập kho", export: "đã xuất kho", adjust: "đã điều chỉnh tồn", stocktake: "đã kiểm kho" };
const APPROVAL_WORDS: Record<string, string> = {
  submitted: "gửi yêu cầu duyệt", approved: "đã duyệt sản phẩm", rejected: "đã từ chối sản phẩm", cancelled: "đã rút yêu cầu về",
};

/** The words before and after the linked order or the product name. */
export function activityText({ type, action, actor, quantity }: { type: string; action: string; actor: string | null; quantity: number | null }): [string, string] {
  const who = actor ?? "Hệ thống";
  if (type === "stock") {
    const amount = quantity ?? 0;
    return [`${who} ${STOCK_WORDS[action] ?? "đã cập nhật kho"}`, `: ${amount > 0 ? "+" : amount < 0 ? "−" : ""}${Math.abs(amount)}.`];
  }
  return [`${who} ${(type === "order" ? ORDER_WORDS : APPROVAL_WORDS)[action] ?? "đã cập nhật"}`, "."];
}
