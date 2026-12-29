import { api } from "../../../services/api";

export interface InventoryRecord {
  id: number;
  variant_id: number;
  quantity: number;
  reserved_quantity: number;
  min_stock: number;
  max_stock: number | null;
  variant?: {
    id: number;
    name?: string;
    sku: string;
    product?: {
      id: number;
      name: string;
      sku: string;
    };
  };
}

export interface StockTransactionRecord {
  id: number;
  variant_id: number;
  type: string;
  quantity: number;
  quantity_before: number | null;
  quantity_after: number | null;
  note: string | null;
  created_at: string;
  performer?: { id: number; name: string; username?: string } | null;
  variant?: {
    id: number;
    name?: string;
    sku: string;
    product?: { id: number; name: string; sku: string };
  };
}

export interface StocktakingRecord {
  id: number;
  code: string;
  status: "draft" | "completed";
  note: string | null;
  created_at: string;
  completed_at: string | null;
  creator?: { id: number; name: string };
  items: Array<{
    id: number;
    variant_id: number;
    system_qty: number;
    counted_qty: number;
    difference: number;
    note: string | null;
    variant?: {
      id: number;
      name?: string;
      sku: string;
      product?: { id: number; name: string; sku: string };
    };
  }>;
}

export async function fetchInventory(params?: {
  q?: string;
  low?: number;
  per_page?: number;
}) {
  const res = await api.get("/admin/inventory", { params });
  return res.data;
}

export async function fetchInventoryTransactions(params?: {
  variant_id?: number;
  type?: string;
  per_page?: number;
}) {
  const res = await api.get("/admin/inventory/transactions", { params });
  return res.data;
}

export async function mutateInventory(payload: {
  variant_id: number;
  type: "import" | "export" | "adjust";
  quantity: number;
  note: string;
}) {
  const res = await api.post("/admin/inventory/transactions", payload);
  return res.data;
}

export async function fetchStocktakings(params?: { per_page?: number }) {
  const res = await api.get("/admin/inventory/stocktakings", { params });
  return res.data;
}

export async function createStocktaking(payload: {
  note?: string;
  complete_now?: boolean;
  items: Array<{ variant_id: number; counted_qty: number; note?: string }>;
}) {
  const res = await api.post("/admin/inventory/stocktakings", payload);
  return res.data;
}

export async function completeStocktaking(id: number) {
  const res = await api.post(`/admin/inventory/stocktakings/${id}/complete`);
  return res.data;
}
