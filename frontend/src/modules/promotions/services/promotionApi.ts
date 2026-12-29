import { api } from "../../../services/api";

export interface CouponRecord {
  id: number;
  promotion_id: number;
  code: string;
  is_active: boolean;
  usage_limit: number | null;
  used_count: number;
}

export interface PromotionConditionRecord {
  id: number;
  promotion_id: number;
  condition_type: string;
  condition_value: Record<string, unknown> | null;
}

export interface PromotionRecord {
  id: number;
  name: string;
  type: "percent" | "fixed";
  value: number | string;
  starts_at: string | null;
  ends_at: string | null;
  is_active: boolean;
  usage_limit: number | null;
  per_user_limit: number | null;
  used_count: number;
  min_order_amount: number | string;
  max_discount_amount: number | string | null;
  description: string | null;
  coupons: CouponRecord[];
  conditions: PromotionConditionRecord[];
}

export interface PromotionPayload {
  name: string;
  type: "percent" | "fixed";
  value: number;
  starts_at?: string | null;
  ends_at?: string | null;
  is_active?: boolean;
  usage_limit?: number | null;
  per_user_limit?: number | null;
  min_order_amount?: number;
  max_discount_amount?: number | null;
  description?: string | null;
  code?: string;
}

export interface CouponValidateResponse {
  valid: boolean;
  message: string;
  code?: string;
  discount_amount: number;
  final_subtotal: number;
  promotion?: {
    id: number;
    name: string;
    type: "percent" | "fixed";
    value: number | string;
  };
}

export async function fetchAdminPromotions(params?: {
  q?: string;
  status?: string;
  per_page?: number;
}) {
  const res = await api.get("/admin/promotions", { params });
  return res.data;
}

export async function createPromotion(payload: PromotionPayload) {
  const res = await api.post("/admin/promotions", payload);
  return res.data;
}

export async function updatePromotion(id: number, payload: Partial<PromotionPayload>) {
  const res = await api.put(`/admin/promotions/${id}`, payload);
  return res.data;
}

export async function togglePromotionStatus(id: number, is_active?: boolean) {
  const res = await api.patch(`/admin/promotions/${id}/status`, {
    ...(typeof is_active === "boolean" ? { is_active } : {}),
  });
  return res.data;
}

export async function addCouponToPromotion(
  promotionId: number,
  payload: { code: string; usage_limit?: number | null; is_active?: boolean },
) {
  const res = await api.post(`/admin/promotions/${promotionId}/coupons`, payload);
  return res.data;
}

export async function toggleCouponStatus(couponId: number, is_active?: boolean) {
  const res = await api.patch(`/admin/coupons/${couponId}/status`, {
    ...(typeof is_active === "boolean" ? { is_active } : {}),
  });
  return res.data;
}

export async function validateCoupon(payload: {
  code: string;
  subtotal: number;
  items?: Array<{ variant_id?: number; product_id?: number; quantity?: number }>;
}): Promise<CouponValidateResponse> {
  const res = await api.post("/coupons/validate", payload);
  return res.data;
}
