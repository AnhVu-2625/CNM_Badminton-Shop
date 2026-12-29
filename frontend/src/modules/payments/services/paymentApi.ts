import { api } from "../../../services/api";

export interface PaymentEventRecord {
  id: number;
  event_type: string;
  status: string;
  amount: number | string | null;
  currency: string | null;
  note: string | null;
  created_at: string;
  actor?: { id: number; name: string } | null;
}

export interface PaymentRecord {
  id: number;
  order_id: number;
  provider: string;
  provider_session_id: string | null;
  provider_payment_intent_id: string | null;
  provider_refund_id: string | null;
  amount: number | string;
  refunded_amount: number | string;
  currency: string;
  status: "pending" | "paid" | "failed" | "refunded" | "cancelled";
  paid_at: string | null;
  refunded_at: string | null;
  refund_reason: string | null;
  created_at: string;
  order?: {
    id: number;
    code: string;
    customer_name: string;
    customer_phone: string;
    status: string;
    payment_status: string;
    payment_method: string;
    total: number | string;
  };
  events?: PaymentEventRecord[];
}

export async function createStripeSession(orderId: number) {
  const res = await api.post(`/payments/orders/${orderId}/stripe-session`);
  return res.data;
}

export async function fetchOrderPaymentStatus(orderId: number) {
  const res = await api.get(`/payments/orders/${orderId}`);
  return res.data;
}

export async function fetchAdminPayments(params?: {
  q?: string;
  status?: string;
  provider?: string;
  per_page?: number;
}) {
  const res = await api.get("/admin/payments", { params });
  return res.data;
}

export async function fetchAdminPaymentDetail(id: number) {
  const res = await api.get(`/admin/payments/${id}`);
  return res.data;
}

export async function collectCodPayment(orderId: number, note?: string) {
  const res = await api.post(`/admin/payments/orders/${orderId}/cod-collect`, {
    note,
  });
  return res.data;
}

export async function refundStripePayment(
  orderId: number,
  payload: { reason: string; amount?: number; cancel_order?: boolean },
) {
  const res = await api.post(
    `/admin/payments/orders/${orderId}/refund`,
    payload,
  );
  return res.data;
}
