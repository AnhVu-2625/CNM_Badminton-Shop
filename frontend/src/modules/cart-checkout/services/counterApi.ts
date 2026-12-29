import { api } from "../../../services/api";
import type { BillLine, CounterProduct } from "./counterLogic";

export type CounterMethod = "pos_cash" | "pos_transfer";
export type CounterOrder = {
  id: number;
  code: string;
  customer_name: string;
  payment_method: CounterMethod;
  total: number;
  items: { variant_id: number; product_name: string; variant_name: string | null; quantity: number; line_total: string }[];
};

export const searchProducts = async (q: string) =>
  (await api.get<{ data: CounterProduct[] }>(`/admin/counter/products?${new URLSearchParams({ q })}`)).data.data;

export async function sell(
  bill: BillLine[],
  details: { payment_method: CounterMethod; customer_name: string; customer_phone: string; expected_total: number },
  idempotencyKey: string,
) {
  const payload = {
    ...details,
    customer_name: details.customer_name.trim() || null,
    customer_phone: details.customer_phone.trim() || null,
    items: bill.map((line) => ({ variant_id: line.product.variant_id, quantity: line.quantity })),
  };
  return (await api.post<{ data: CounterOrder }>("/admin/counter/orders", payload, { headers: { "Idempotency-Key": idempotencyKey } })).data.data;
}
