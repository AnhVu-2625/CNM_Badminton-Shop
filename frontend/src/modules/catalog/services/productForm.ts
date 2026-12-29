// Turns a product into form values and back. No React here, so tests can load it directly.
export type VariantForm = {
  id?: number; key: string; sku: string; name: string; price: string; compare_at_price: string; quantity: string; is_active: boolean;
  /** Attributes the form does not show; the API clears whatever is not sent back. */
  rest: { color?: string | null; size?: string | null; weight_grams?: number | null; grip_size?: string | null };
};
export type ProductForm = {
  name: string; slug: string; sku: string; category_id: string; brand_id: string; base_price: string; status: string;
  thumbnail: string; short_description: string; description: string; is_featured: boolean; variants: VariantForm[];
};
export type AdminProduct = {
  id: number; name: string; slug: string; sku: string; category_id: number; brand_id: number | null; base_price: number | string; status: string;
  thumbnail: string | null; short_description: string | null; description: string | null; is_featured: boolean; updated_at: string;
  has_pending_request: boolean;
  category: { id: number; name: string; slug: string } | null;
  brand: { id: number; name: string } | null;
  variants: {
    id: number; sku: string; name: string | null; price: number | string; compare_at_price: number | string | null; is_active: boolean;
    color: string | null; size: string | null; weight_grams: number | null; grip_size: string | null;
    inventory: { quantity: number; reserved_quantity: number; min_stock: number } | null;
  }[];
};

export const PRODUCT_STATUS: Record<string, string> = { active: "Đang bán", inactive: "Ngừng bán", out_of_stock: "Hết hàng", draft: "Bản nháp", pending: "Chờ duyệt" };

const amount = (value: number | string | null) => (value === null ? "" : String(Math.round(Number(value))));
export const digits = (text: string) => text.replace(/\D/g, "").slice(0, 12);

let made = 0;
export const newVariant = (price = ""): VariantForm =>
  ({ key: `new-${++made}`, sku: "", name: "", price, compare_at_price: "", quantity: "", is_active: true, rest: {} });

export const emptyForm = (): ProductForm => ({
  name: "", slug: "", sku: "", category_id: "", brand_id: "", base_price: "", status: "active", thumbnail: "", short_description: "", description: "",
  is_featured: false, variants: [{ ...newVariant(), name: "One Size" }],
});

export const formOf = (product: AdminProduct): ProductForm => ({
  name: product.name, slug: product.slug, sku: product.sku, category_id: String(product.category_id), brand_id: String(product.brand_id ?? ""),
  base_price: amount(product.base_price), status: product.status, thumbnail: product.thumbnail ?? "", short_description: product.short_description ?? "",
  description: product.description ?? "", is_featured: !!product.is_featured,
  variants: product.variants.map((v) => ({
    id: v.id, key: String(v.id), sku: v.sku, name: v.name ?? "", price: amount(v.price), compare_at_price: amount(v.compare_at_price), quantity: "", is_active: !!v.is_active,
    rest: { color: v.color, size: v.size, weight_grams: v.weight_grams, grip_size: v.grip_size },
  })),
});

/** Customers pay the variant price, so variants that followed the product price keep following it. */
export const withBasePrice = (form: ProductForm, base_price: string): ProductForm => ({
  ...form, base_price, variants: form.variants.map((v) => (v.price === form.base_price ? { ...v, price: base_price } : v)),
});

export const slugOf = (text: string) =>
  text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export function formProblem(form: ProductForm): string | null {
  if (!form.name.trim() || !form.sku.trim()) return "Nhập tên và mã SKU của sản phẩm.";
  if (!form.category_id) return "Chọn danh mục.";
  if (!Number(form.base_price)) return "Giá bán phải lớn hơn 0.";
  if (!form.variants.length) return "Sản phẩm cần ít nhất một phân loại để bán.";
  for (const v of form.variants) {
    if (!v.name.trim()) return "Nhập tên cho từng phân loại, ví dụ 4U G5 hoặc 42.";
    if (!Number(v.price)) return `Giá của phân loại ${v.name} phải lớn hơn 0.`;
    if (v.compare_at_price && Number(v.compare_at_price) <= Number(v.price)) return `Giá niêm yết của phân loại ${v.name} phải cao hơn giá bán.`;
  }
  return null;
}

export function payloadOf(form: ProductForm) {
  const text = (value: string) => value.trim() || null;
  const { slug, ...fields } = form;
  return {
    ...fields, name: form.name.trim(), sku: form.sku.trim(), ...(slug && { slug }),
    category_id: Number(form.category_id), brand_id: form.brand_id ? Number(form.brand_id) : null, base_price: Number(form.base_price),
    thumbnail: text(form.thumbnail), short_description: text(form.short_description), description: text(form.description),
    variants: form.variants.map((v) => ({
      ...v.rest, sku: v.sku.trim() || `${form.sku.trim()}-${slugOf(v.name)}`, name: v.name.trim(), price: Number(v.price),
      compare_at_price: v.compare_at_price ? Number(v.compare_at_price) : null, is_active: v.is_active,
      // Stock of an existing variant only changes through a receipt, which writes the ledger.
      ...(v.id ? { id: v.id } : { quantity: Number(v.quantity || 0) }),
    })),
  };
}

export function stockOf(product: Pick<AdminProduct, "variants">) {
  const rows = product.variants.filter((v) => v.is_active && v.inventory).map((v) => ({ left: v.inventory!.quantity - v.inventory!.reserved_quantity, min: v.inventory!.min_stock }));
  return { sellable: rows.reduce((sum, row) => sum + Math.max(0, row.left), 0), low: rows.filter((row) => row.left <= row.min).length };
}
