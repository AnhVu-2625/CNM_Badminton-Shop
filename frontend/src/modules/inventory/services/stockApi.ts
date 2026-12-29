import { bySize } from "../../catalog/services/stock";
import { api } from "../../../services/api";
import type { AdminPage } from "../../../shared/admin/useAdminList";

export type StockItem = {
  id: number; variant_id: number; quantity: number; reserved_quantity: number; min_stock: number;
  variant: {
    id: number; sku: string; name: string | null; is_active: boolean;
    product: { id: number; name: string; sku: string; slug: string; status: string; thumbnail: string | null; category: { name: string; slug: string } | null };
  };
};
export type StockPage = AdminPage<StockItem> & { can_receive: boolean };
export type Movement = { type: string; quantity: number; note: string | null; at: string; actor: string | null };

export const findStock = async (q: string) => (await api.get<StockPage>(`/admin/inventory?${new URLSearchParams({ q, per_page: "50", sort: "name" })}`)).data.data;
/** Every size of one product, in reading order. The name is the only product filter the list has. */
export const fetchSizes = async (product: { id: number; name: string }) =>
  (await findStock(product.name.slice(0, 100)))
    .filter((item) => item.variant.product.id === product.id)
    .sort((a, b) => bySize(a.variant, b.variant));
export const fetchMovements = async (id: number) => (await api.get<{ data: StockItem & { movements: Movement[] } }>(`/admin/inventory/${id}`)).data.data;
/** Sends the difference, and the quantity on screen so a sale made meanwhile is noticed. */
export const correct = async (variant_id: number, change: number, expected_quantity: number, note: string) =>
  (await api.post<{ message: string }>("/admin/inventory/transactions", { variant_id, type: "adjust", quantity: change, expected_quantity, note })).data.message;
export const receive = async (items: { variant_id: number; quantity: number }[], note: string, key: string) =>
  (await api.post<{ message: string }>("/admin/inventory/receipts", { items, note: note.trim() || null }, { headers: { "Idempotency-Key": key } })).data.message;
