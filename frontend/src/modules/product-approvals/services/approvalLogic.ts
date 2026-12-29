// Shows what a request would change. No React here, so tests can load it directly.
type Data = Record<string, unknown>;
type Named = { id: number; name: string };
export type Change = { label: string; before: string; after: string };

export const TYPE_LABELS: Record<string, string> = { create: "Thêm sản phẩm", update: "Cập nhật sản phẩm", delete: "Ngừng kinh doanh" };
export const STATUS: Record<string, { label: string; tone: "amber" | "red" | "green" | "grey" }> = {
  pending: { label: "Chờ duyệt", tone: "amber" }, approved: { label: "Đã duyệt", tone: "green" }, rejected: { label: "Từ chối", tone: "red" }, cancelled: { label: "Đã hủy", tone: "grey" },
};
export const HISTORY: Record<string, string> = { submitted: "Gửi yêu cầu", approved: "Duyệt", rejected: "Từ chối", cancelled: "Hủy yêu cầu" };
export const requestCode = (id: number) => `PD-${String(id).padStart(4, "0")}`;

const PRODUCT_STATUS: Record<string, string> = { active: "Đang bán", inactive: "Ngừng bán", out_of_stock: "Hết hàng", draft: "Bản nháp", pending: "Chờ duyệt" };
const blank = (value: unknown) => value === null || value === undefined || value === "";
const price = (value: unknown) => (blank(value) ? "" : `${Math.round(Number(value)).toLocaleString("vi-VN")}₫`);
const text = (value: unknown) => (blank(value) ? "" : typeof value === "object" ? JSON.stringify(value) : String(value));
const yes = (value: unknown) => (value ? "Có" : "Không");

/** Fields that were sent but are equal to the current value are left out, so the reviewer only sees real changes. */
export function changesOf(old: Data | null | undefined, proposed: Data | null | undefined, lookups: { categories: Named[]; brands: Named[] }): Change[] {
  const before = old ?? {}, after = proposed ?? {};
  const name = (list: Named[], relation: string) => (id: unknown) =>
    blank(id) ? "" : (list.find((item) => item.id === Number(id))?.name ?? (Number((before[relation] as Named | null)?.id) === Number(id) ? (before[relation] as Named).name : `#${text(id)}`));
  const fields: [string, string, (value: unknown) => string][] = [
    ["name", "Tên", text], ["sku", "Mã SKU", text], ["category_id", "Danh mục", name(lookups.categories, "category")], ["brand_id", "Thương hiệu", name(lookups.brands, "brand")],
    ["base_price", "Giá bán", price], ["status", "Trạng thái", (value) => PRODUCT_STATUS[text(value)] ?? text(value)], ["is_featured", "Nổi bật", yes],
    ["thumbnail", "Ảnh", text], ["short_description", "Mô tả ngắn", text], ["description", "Mô tả", text],
  ];
  const changes = fields.filter(([key]) => key in after).map(([key, label, show]) => ({ label, before: old ? show(before[key]) : "", after: show(after[key]) }));

  if (after.specs && typeof after.specs === "object") {
    const was = (before.specs ?? {}) as Data, now = after.specs as Data;
    for (const key of new Set([...Object.keys(was), ...Object.keys(now)])) changes.push({ label: key, before: text(was[key]), after: text(now[key]) });
  }
  if (Array.isArray(after.variants)) {
    const now = after.variants as Data[], was = (before.variants ?? []) as Data[];
    const show = (v?: Data) => (v ? [text(v.name), price(v.price), !blank(v.compare_at_price) && `niêm yết ${price(v.compare_at_price)}`, v.is_active === false && "ngừng bán"].filter(Boolean).join(", ") : "");
    for (const v of now) {
      const same = was.find((item) => v.id && item.id === v.id);
      changes.push({ label: `Phân loại ${text(v.name) || text(v.sku)}`, before: show(same), after: show(v) + (!same && v.quantity ? `, tồn ${text(v.quantity)}` : "") });
    }
    for (const v of was) if (!now.some((item) => item.id === v.id)) changes.push({ label: `Phân loại ${text(v.name) || text(v.sku)}`, before: show(v), after: "Bỏ" });
  }
  return changes.filter((change) => change.before !== change.after);
}
