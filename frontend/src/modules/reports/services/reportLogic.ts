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
  const lastMonthEnd = shift(monthStart, -1);
  return [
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

/** Shows at most `room` labels, evenly spaced. */
export const labelStep = (count: number, room: number) => Math.max(1, Math.ceil(count / room));

export const EXPORTS: Record<ExportType, { label: string; file: string }> = {
  revenue: { label: "Đơn tính vào doanh thu", file: "doanh-thu" },
  orders: { label: "Mọi đơn đặt trong kỳ", file: "don-hang" },
  products: { label: "Sản phẩm bán chạy", file: "ban-chay" },
  stock: { label: "Tồn kho", file: "ton-kho" },
};
export const exportName = (type: ExportType, { from, to }: Range) => `${EXPORTS[type].file}_${from}_${to}.csv`;
