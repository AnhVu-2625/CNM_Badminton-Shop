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

export const findStock = async (q: string) => (await api.get<StockPage>(`/admin/inventory?${new URLSearchParams({ q, per_page: "8", sort: "name" })}`)).data.data;
export const fetchMovements = async (id: number) => (await api.get<{ data: StockItem & { movements: Movement[] } }>(`/admin/inventory/${id}`)).data.data;
export const receive = async (items: { variant_id: number; quantity: number }[], note: string) =>
  (await api.post<{ message: string }>("/admin/inventory/receipts", { items, note: note.trim() || null })).data.message;
