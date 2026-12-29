import { isAxiosError } from "axios";

/** What to tell the user when a request fails. Validation messages are more precise than the summary. */
export function problemOf(error: unknown): string {
  if (!isAxiosError(error)) return "Có lỗi xảy ra. Vui lòng thử lại.";
  if (!error.response) return "Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.";
  const data = error.response.data as { message?: string; errors?: Record<string, string[]> } | undefined;
  return Object.values(data?.errors ?? {})[0]?.[0] ?? data?.message ?? "Có lỗi xảy ra. Vui lòng thử lại.";
}

/** Page buttons: first, last and the neighbours of the current page; null is a gap. */
export function pageNumbers(current: number, last: number): (number | null)[] {
  const shown = [...new Set([1, current - 1, current, current + 1, last])].filter((page) => page >= 1 && page <= last).sort((a, b) => a - b);
  return shown.flatMap((page, i) => {
    const skipped = page - (shown[i - 1] ?? 0) - 1;
    return skipped === 0 ? [page] : skipped === 1 ? [page - 1, page] : [null, page];
  });
}

export type Cell = string | number | null | undefined;

/** A leading = + - @ would run as a formula when the file is opened in Excel. */
export function toCsv(rows: Cell[][]): string {
  const cell = (value: Cell) => {
    const text = typeof value === "string" && /^[=+\-@\t\r]/.test(value) ? `'${value}` : String(value ?? "");
    return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  };
  return "\uFEFF" + rows.map((row) => row.map(cell).join(",")).join("\r\n");
}

/** New query string after a filter changed. Any change except the page itself goes back to page 1. */
export function withFilters(now: URLSearchParams, change: Record<string, string>): URLSearchParams {
  const next = new URLSearchParams(now);
  next.delete("page");
  for (const [name, value] of Object.entries(change)) {
    if (value) next.set(name, value);
    else next.delete(name);
  }
  return next;
}

/** What the API receives: the page's defaults, overridden by the address bar. "all" switches a default off. */
export function requestQuery(query: string, defaults: string): string {
  const asked = new URLSearchParams({ ...Object.fromEntries(new URLSearchParams(defaults)), ...Object.fromEntries(new URLSearchParams(query)) });
  for (const [name, value] of [...asked]) if (value === "all") asked.delete(name);
  return asked.toString();
}
