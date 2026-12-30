import { api } from "../../../services/api";
import type { Product } from "../../../types/index";
import type { BankTransferInfo } from "../../cart-checkout/services/cartApi";
import { toQuery, type OrderStatus } from "./orderLogic";

import type { Service } from "../../badminton-utilities/services/shared";

export type OrderLine = {
  stringing?: Service;
  id: number;
  product_id: number | null;
  variant_id: number | null;
  product_name: string;
  variant_name: string | null;
  sku: string;
  quantity: number;
  unit_price: number | string;
  line_total: number | string;
  product: Product | null;
};
export type TimelineEntry = { action: string; at: string; note: string | null; actor?: string | null };
export type OrderBase = {
  can_remind?: boolean;
  string_reminder?: { sessions: number; enabled: boolean; due_at?: string; sent_at?: string } | null;
  id: number;
  code: string;
  status: OrderStatus;
  awaiting_payment: boolean;
  payment_status: string;
  payment_method: string;
  source: "online" | "pos";
  subtotal: number | string;
  discount_amount: number | string;
  shipping_fee: number | string;
  total: number | string;
  coupon_code: string | null;
  customer_name: string;
  customer_email: string | null;
  customer_phone: string;
  shipping_address: Record<string, unknown> | null;
  note: string | null;
  created_at: string;
  cancel_reason: string | null;
  cancel_requested_at: string | null;
  items: OrderLine[];
  shipment: {
    carrier: string | null;
    tracking_code: string | null;
    shipped_at: string | null;
    delivered_at: string | null;
  } | null;
  timeline?: TimelineEntry[];
};
export type CustomerOrder = OrderBase & {
  cancel: "now" | "request" | "requested" | null;
  bank_transfer?: BankTransferInfo | null;
};
export type StaffOrder = OrderBase & {
  /** available is false when the employee can no longer process orders. */
  assignee: { id: number; name: string; available: boolean } | null;
  next: OrderStatus[];
  can_claim: boolean;
  needs_refund: boolean;
  /** What has been waiting too long, in words, or null. */
  late: string | null;
  failed_deliveries: number;
  can_report_failure: boolean;
  /** An admin can record that a bank transfer was sent back. */
  can_refund: boolean;
  /** An admin can undo a counter sale made today. */
  can_void: boolean;
  /** A bank transfer the shop has not confirmed yet. */
  awaits_transfer: boolean;
};
export type Page<T> = { data: T[]; current_page: number; last_page: number; total: number };
export type CustomerPage = Page<CustomerOrder> & { counts: Record<string, number> };
export type StaffPage = Page<StaffOrder> & { counts: Record<string, number> };
type Filters = Record<string, string | number | null | undefined>;
type Saved<T> = { data: T; message: string };

const url = (path: string, filters: Filters) => {
  const query = toQuery(filters);
  return query ? `${path}?${query}` : path;
};

export const fetchMyOrders = async (filters: Filters) =>
  (await api.get<CustomerPage>(url("/my/orders", filters))).data;
export const fetchMyOrder = async (id: string) =>
  (await api.get<{ data: CustomerOrder }>(`/my/orders/${id}`)).data.data;
export const cancelMyOrder = async (id: number, reason: string) =>
  (await api.post<Saved<CustomerOrder>>(`/my/orders/${id}/cancel`, { reason: reason || null })).data;

export const fetchOrders = async (filters: Filters) => (await api.get<StaffPage>(url("/admin/orders", filters))).data;
export const fetchOrder = async (id: string) => (await api.get<{ data: StaffOrder }>(`/admin/orders/${id}`)).data.data;
export const fetchStaff = async () =>
  (await api.get<{ data: { id: number; name: string }[] }>("/admin/orders/staff")).data.data;
export type MovePayload = { status: OrderStatus; note?: string; carrier?: string; tracking_code?: string };
export const moveOrder = async (id: number, payload: MovePayload) =>
  (await api.patch<Saved<StaffOrder>>(`/admin/orders/${id}/status`, payload)).data;
export const assignOrder = async (id: number, user_id: number | null) =>
  (await api.patch<Saved<StaffOrder>>(`/admin/orders/${id}/assignee`, { user_id })).data;
export const reportFailedDelivery = async (id: number, note: string, seen_failures: number) =>
  (await api.post<Saved<StaffOrder>>(`/admin/orders/${id}/failed-delivery`, { note, seen_failures })).data;
export const confirmTransfer = async (id: number, note: string) =>
  (await api.post<Saved<StaffOrder>>(`/admin/orders/${id}/transfer`, { note: note || null })).data;
export const refundTransfer = async (id: number, note: string) =>
  (await api.post<Saved<StaffOrder>>(`/admin/orders/${id}/refund`, { note: note || null })).data;
export const voidCounterSale = async (id: number, note: string) =>
  (await api.post<Saved<StaffOrder>>(`/admin/orders/${id}/void`, { note })).data;
export const answerCancelRequest = async (id: number, approve: boolean, note: string) =>
  (await api.post<Saved<StaffOrder>>(`/admin/orders/${id}/cancel-request`, { approve, note: note || null })).data;
