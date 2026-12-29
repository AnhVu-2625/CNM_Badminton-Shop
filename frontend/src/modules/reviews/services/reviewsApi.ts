import { api } from "../../../services/api";

export type ReviewStatus = "pending" | "approved" | "hidden";

export interface ReviewUser {
  id: number;
  name: string;
  email?: string;
  avatar?: string | null;
}

export interface ReviewProductRef {
  id: number;
  name: string;
  slug: string;
  thumbnail?: string | null;
}

export interface ReviewOrderRef {
  id: number;
  code: string;
  status: string;
  user_id?: number;
}

export interface ReviewItem {
  id: number;
  user_id: number;
  product_id: number;
  order_item_id: number;
  rating: number;
  content: string | null;
  images?: string[] | null;
  status: ReviewStatus;
  created_at: string;
  updated_at?: string;
  user?: ReviewUser | null;
  product?: ReviewProductRef | null;
  order_item?: {
    id: number;
    order_id: number;
    order?: ReviewOrderRef | null;
  } | null;
  orderItem?: {
    id: number;
    order_id: number;
    order?: ReviewOrderRef | null;
  } | null;
}

export interface RatingSummary {
  average: number;
  count: number;
  with_images_count?: number;
  distribution: Record<string, number>;
}

export interface PaginatedReviews {
  current_page: number;
  data: ReviewItem[];
  total: number;
  per_page: number;
  last_page: number;
  summary?: RatingSummary;
}

export interface EligibleReviewOrderItem {
  id: number;
  order_id: number;
  product_id: number;
  product_name: string;
  order?: ReviewOrderRef | null;
  product?: ReviewProductRef | null;
}

export interface CreateReviewPayload {
  order_item_id: number;
  product_id: number;
  rating: number;
  content?: string;
  images?: string[];
}

export interface UpdateReviewPayload {
  rating?: number;
  content?: string;
  images?: string[];
}

export function extractReviewError(err: unknown, fallback: string): string {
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

export function parseImageLines(raw: string): string[] {
  return raw
    .split(/\r?\n|,/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 5);
}

export async function fetchProductReviews(
  productSlugOrId: string | number,
  page = 1,
  perPage = 10,
  filters?: { rating?: number; has_images?: boolean },
): Promise<PaginatedReviews> {
  const params: Record<string, string | number> = {
    page,
    per_page: perPage,
  };
  if (filters?.rating && filters.rating >= 1 && filters.rating <= 5) {
    params.rating = filters.rating;
  }
  if (filters?.has_images) {
    params.has_images = 1;
  }
  const r = await api.get(
    `/products/${encodeURIComponent(String(productSlugOrId))}/reviews`,
    { params },
  );
  return {
    current_page: r.data.current_page ?? 1,
    data: Array.isArray(r.data.data) ? r.data.data : [],
    total: r.data.total ?? 0,
    per_page: r.data.per_page ?? perPage,
    last_page: r.data.last_page ?? 1,
    summary: r.data.summary,
  };
}

export async function uploadReviewImage(file: File): Promise<string> {
  const formData = new FormData();
  formData.append("image", file);
  const r = await api.post("/reviews/images", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return String(r.data?.data?.path || "");
}

export async function fetchMyReviews(
  page = 1,
  perPage = 10,
): Promise<PaginatedReviews> {
  const r = await api.get("/reviews/mine", {
    params: { page, per_page: perPage },
  });
  return {
    current_page: r.data.current_page ?? 1,
    data: Array.isArray(r.data.data) ? r.data.data : [],
    total: r.data.total ?? 0,
    per_page: r.data.per_page ?? perPage,
    last_page: r.data.last_page ?? 1,
  };
}

export async function fetchEligibleReviews(): Promise<
  EligibleReviewOrderItem[]
> {
  const r = await api.get("/reviews/eligible");
  return Array.isArray(r.data.data) ? r.data.data : [];
}

export async function createReview(
  payload: CreateReviewPayload,
): Promise<ReviewItem> {
  const r = await api.post("/reviews", payload);
  return r.data.data;
}

export async function updateReview(
  reviewId: number,
  payload: UpdateReviewPayload,
): Promise<ReviewItem> {
  const r = await api.patch(`/reviews/${reviewId}`, payload);
  return r.data.data;
}

export function reviewUpdateNotice(status: ReviewStatus): string {
  if (status === "hidden") {
    return "Đã lưu đánh giá. Đánh giá vẫn đang bị ẩn bởi Admin.";
  }
  if (status === "pending") {
    return "Đã lưu đánh giá. Đánh giá đang chờ Admin duyệt lại.";
  }
  return "Đã lưu đánh giá.";
}

export async function deleteReview(reviewId: number): Promise<string> {
  const r = await api.delete(`/reviews/${reviewId}`);
  return r.data?.message || "Đã xóa đánh giá.";
}

export async function fetchAdminReviews(params: {
  status?: string;
  rating?: string;
  product_id?: string;
  q?: string;
  page?: number;
  per_page?: number;
}): Promise<PaginatedReviews> {
  const clean: Record<string, string | number> = {};
  if (params.status) clean.status = params.status;
  if (params.rating) clean.rating = params.rating;
  if (params.product_id) clean.product_id = params.product_id;
  if (params.q?.trim()) clean.q = params.q.trim();
  clean.page = params.page ?? 1;
  clean.per_page = params.per_page ?? 15;

  const r = await api.get("/admin/reviews", { params: clean });
  return {
    current_page: r.data.current_page ?? 1,
    data: Array.isArray(r.data.data) ? r.data.data : [],
    total: r.data.total ?? 0,
    per_page: r.data.per_page ?? 15,
    last_page: r.data.last_page ?? 1,
  };
}

export async function moderateReviewStatus(
  reviewId: number,
  status: ReviewStatus,
): Promise<ReviewItem> {
  const r = await api.patch(`/admin/reviews/${reviewId}/status`, { status });
  return r.data.data;
}
