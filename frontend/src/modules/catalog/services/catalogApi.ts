import { api } from "../../../services/api";
import type { Brand, Category, Product } from "../../../types/index";
import type { RatingSummary } from "../../reviews/services/reviewsApi";

export interface ShopInfo {
  name: string;
  address: string;
  phone: string;
  email: string;
  hours: string;
  shipping_note?: string;
}

export interface AdminCategoryItem extends Category {
  parent_id?: number | null;
  parent?: { id: number; name: string } | null;
  description?: string | null;
  image?: string | null;
  is_active: boolean;
  products_count?: number;
}

export interface AdminBrandItem extends Brand {
  logo?: string | null;
  description?: string | null;
  is_active: boolean;
  products_count?: number;
}

export interface ProductImageItem {
  id: number;
  product_id?: number;
  variant_id?: number | null;
  path: string;
  is_primary: boolean;
  sort_order?: number;
}

export interface ProductDetailResponse {
  product: Product;
  ratingSummary: RatingSummary | null;
  related: Product[];
}

export interface ProductVariantPayload {
  id?: number;
  sku: string;
  name: string;
  price: number;
  quantity?: number;
  color?: string | null;
  size?: string | null;
  grip_size?: string | null;
  is_active?: boolean;
}

export interface ProductMutationPayload {
  category_id: number;
  brand_id: number | null;
  name: string;
  slug?: string;
  sku: string;
  short_description?: string;
  description?: string;
  base_price: number;
  status: string;
  is_featured?: boolean;
  thumbnail?: string;
  specs?: Record<string, string | number>;
  variants: ProductVariantPayload[];
}

const SPEC_LABELS: Record<string, string> = {
  weight_class: "Trọng lượng",
  balance: "Điểm cân bằng",
  flex: "Độ cứng thân vợt",
  shaft: "Chất liệu thân",
  max_tension: "Mức căng tối đa",
  playing_style: "Lối chơi phù hợp",
  upper: "Thân giày (Upper)",
  midsole: "Đế giữa (Midsole)",
  outsole: "Đế ngoài (Outsole)",
  size_range: "Dải size",
  court: "Mặt sân",
  color: "Màu sắc",
  weight: "Trọng lượng",
  level: "Trình độ",
  category: "Phân loại",
  sport: "Môn thể thao",
  material: "Chất liệu",
  pack: "Quy cách đóng gói",
  speed: "Tốc độ cầu",
  capacity: "Sức chứa",
  size: "Kích thước",
};

export function formatSpecLabel(key: string): string {
  return SPEC_LABELS[key] || key.replace(/_/g, " ");
}

export function extractCatalogError(err: unknown, fallback: string): string {
  const res = (
    err as {
      response?: {
        data?: { message?: string; errors?: Record<string, string[]> };
      };
    }
  )?.response;
  const firstError = res?.data?.errors
    ? Object.values(res.data.errors).flat()[0]
    : undefined;
  return firstError || res?.data?.message || fallback;
}

export async function fetchPublicCategories(): Promise<Category[]> {
  const r = await api.get("/categories");
  const list = r.data?.data ?? r.data;
  return Array.isArray(list) ? list : [];
}

export async function fetchPublicBrands(): Promise<Brand[]> {
  const r = await api.get("/brands");
  const list = r.data?.data ?? r.data;
  return Array.isArray(list) ? list : [];
}

export async function fetchShopInfo(): Promise<ShopInfo | null> {
  const r = await api.get("/shop-info");
  const data = r.data?.data ?? r.data;
  return data && typeof data === "object" ? (data as ShopInfo) : null;
}

export async function fetchProductDetail(
  slug: string,
): Promise<ProductDetailResponse> {
  const r = await api.get(`/products/${encodeURIComponent(slug)}`);
  const product: Product = r.data?.data;
  const rawSummary = r.data?.rating_summary ?? r.data?.data?.rating_summary ?? null;
  const related = Array.isArray(r.data?.related)
    ? (r.data.related as Product[])
    : Array.isArray(r.data?.data?.related)
      ? (r.data.data.related as Product[])
      : [];
  return {
    product,
    ratingSummary: rawSummary,
    related,
  };
}

export async function fetchAdminProducts(params: {
  q?: string;
  status?: string;
  category_id?: string;
  brand_id?: string;
  page?: number;
  per_page?: number;
}) {
  const clean: Record<string, string | number> = {};
  if (params.q?.trim()) clean.q = params.q.trim();
  if (params.status) clean.status = params.status;
  if (params.category_id) clean.category_id = params.category_id;
  if (params.brand_id) clean.brand_id = params.brand_id;
  clean.page = params.page ?? 1;
  clean.per_page = params.per_page ?? 15;
  const r = await api.get("/admin/products", { params: clean });
  return {
    data: Array.isArray(r.data?.data) ? (r.data.data as Product[]) : [],
    total: r.data?.total ?? 0,
    current_page: r.data?.current_page ?? 1,
    last_page: r.data?.last_page ?? 1,
  };
}

export async function createAdminProduct(payload: ProductMutationPayload) {
  const r = await api.post("/admin/products", payload);
  return { status: r.status, message: r.data?.message || "Đã lưu sản phẩm.", data: r.data?.data };
}

export async function updateAdminProduct(
  id: number,
  payload: Partial<ProductMutationPayload>,
) {
  const r = await api.patch(`/admin/products/${id}`, payload);
  return { status: r.status, message: r.data?.message || "Đã cập nhật sản phẩm.", data: r.data?.data };
}

export async function deleteAdminProduct(id: number) {
  const r = await api.delete(`/admin/products/${id}`);
  return { status: r.status, message: r.data?.message || "Đã xử lý sản phẩm." };
}

export async function fetchAdminCategories(q = ""): Promise<AdminCategoryItem[]> {
  const params: Record<string, string | number> = { per_page: 100 };
  if (q.trim()) params.q = q.trim();
  const r = await api.get("/admin/categories", { params });
  return Array.isArray(r.data?.data) ? r.data.data : [];
}

export async function createAdminCategory(payload: {
  name: string;
  slug?: string;
  parent_id?: number | null;
  description?: string;
  is_active: boolean;
}) {
  const r = await api.post("/admin/categories", payload);
  return r.data;
}

export async function updateAdminCategory(
  id: number,
  payload: Partial<{
    name: string;
    slug?: string;
    parent_id?: number | null;
    description?: string;
    is_active: boolean;
  }>,
) {
  const r = await api.patch(`/admin/categories/${id}`, payload);
  return r.data;
}

export async function deleteAdminCategory(id: number) {
  const r = await api.delete(`/admin/categories/${id}`);
  return r.data;
}

export async function fetchAdminBrands(q = ""): Promise<AdminBrandItem[]> {
  const params: Record<string, string | number> = { per_page: 100 };
  if (q.trim()) params.q = q.trim();
  const r = await api.get("/admin/brands", { params });
  return Array.isArray(r.data?.data) ? r.data.data : [];
}

export async function createAdminBrand(payload: {
  name: string;
  slug?: string;
  logo?: string;
  description?: string;
  is_active: boolean;
}) {
  const r = await api.post("/admin/brands", payload);
  return r.data;
}

export async function updateAdminBrand(
  id: number,
  payload: Partial<{
    name: string;
    slug?: string;
    logo?: string;
    description?: string;
    is_active: boolean;
  }>,
) {
  const r = await api.patch(`/admin/brands/${id}`, payload);
  return r.data;
}

export async function deleteAdminBrand(id: number) {
  const r = await api.delete(`/admin/brands/${id}`);
  return r.data;
}

export async function fetchProductImages(
  productId: number,
): Promise<ProductImageItem[]> {
  const r = await api.get(`/admin/products/${productId}/images`);
  const list = r.data?.data ?? r.data;
  return Array.isArray(list) ? list : [];
}

export async function addProductImage(
  productId: number,
  payload: { path: string; is_primary?: boolean; sort_order?: number },
) {
  const r = await api.post(`/admin/products/${productId}/images`, payload);
  return r.data;
}

export async function uploadProductImage(
  productId: number,
  file: File,
  isPrimary = false,
) {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("is_primary", isPrimary ? "1" : "0");
  const r = await api.post(`/admin/products/${productId}/images`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return r.data;
}

export async function updateProductImage(
  productId: number,
  imageId: number,
  payload: { path?: string; is_primary?: boolean; sort_order?: number },
) {
  const r = await api.patch(
    `/admin/products/${productId}/images/${imageId}`,
    payload,
  );
  return r.data;
}

export async function deleteProductImage(productId: number, imageId: number) {
  const r = await api.delete(`/admin/products/${productId}/images/${imageId}`);
  return r.data;
}
