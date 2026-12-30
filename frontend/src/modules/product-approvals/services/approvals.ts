import { isAxiosError } from "axios";
export const url = "/admin/product-approvals";
export const types = {
  create: "Thêm sản phẩm",
  update: "Chỉnh sửa",
  delete: "Ngừng bán",
};
export const stages = {
  pending: "Chờ duyệt",
  approved: "Đã duyệt",
  rejected: "Từ chối",
  cancelled: "Đã hủy",
};
export const events: Record<string, string> = {
  submitted: "Gửi yêu cầu",
  resubmitted: "Gửi lại",
  approved: "Phê duyệt",
  rejected: "Từ chối",
  cancelled: "Hủy yêu cầu",
};
export type Choice = { id: number; name: string };
export type Variant = {
  id?: number;
  sku: string;
  name?: string;
  price: string;
  compare_at_price?: string;
  color?: string;
  size?: string;
  grip_size?: string;
  weight_grams?: string;
  is_active: boolean;
};
export type Draft = {
  id?: number;
  name: string;
  sku: string;
  category_id: string;
  brand_id: string;
  category_name?: string;
  brand_name?: string;
  base_price: string;
  description?: string;
  short_description?: string;
  thumbnail?: string;
  specs?: Record<string, string | number | boolean>;
  variants: Variant[];
  status?: string;
  images?: string[];
};
export type Approval = {
  id: number;
  type: keyof typeof types;
  status: keyof typeof stages;
  product_id?: number;
  reason: string;
  submitted_at: string;
  reviewed_at?: string;
  submitter?: Choice;
  reviewer?: Choice;
  feedback?: { note?: string };
  histories?: {
    id: number;
    actor?: Choice;
    action: string;
    created_at: string;
    note?: string;
  }[];
  old_data?: Draft;
  proposed_data: Draft;
};
export const code = (id: number) => "YC-" + String(id).padStart(3, "0");
export const date = (s: string) => new Date(s).toLocaleString("vi-VN");
export function message(e: unknown) {
  if (isAxiosError(e)) {
    const data = e.response?.data;
    if (e.response?.status === 403)
      return "Bạn không có quyền thực hiện thao tác này.";
    if (e.response?.status === 404)
      return "Không tìm thấy sản phẩm hoặc yêu cầu.";
    if (data?.message && e.response!.status < 500) return data.message;
  }
  return "Không thể kết nối máy chủ. Vui lòng thử lại.";
}
export const statuses: Record<string, string> = {
  active: "Đang bán",
  inactive: "Ngừng bán",
  out_of_stock: "Hết hàng",
  draft: "Bản nháp",
  pending: "Chờ duyệt",
};
