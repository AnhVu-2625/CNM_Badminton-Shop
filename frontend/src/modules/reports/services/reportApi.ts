import { isAxiosError } from "axios";
import { api } from "../../../services/api";
import { toQuery } from "../../orders/services/orderLogic";
import { exportName, type ExportType, type Range } from "./reportLogic";

export type Point = { date: string; revenue: number; orders: number };
type Period = Range & { group: "day" | "month" };
export type Revenue = {
  total: number;
  orders: number;
  average: number;
  goods: number;
  discount: number;
  shipping: number;
};
export type TopProduct = { product_id: number | null; name: string; quantity: number; sales: number; orders: number };
export type Week = Range & { revenue: number; orders: number };
export type Stock = { sellable: number; variants: number; low: number };
export type Leader = {
  product_id: number | null;
  name: string;
  sku: string | null;
  thumbnail: string | null;
  category: string | null;
  group: "gear" | "other";
  quantity: number;
  orders: number;
  sales: number;
  previous_sales: number;
  stock: Stock | null;
};
type Group = { orders: number; total: number };
export type SalesReport = {
  period: Period;
  revenue: Revenue;
  previous: Period & { revenue: Revenue };
  weeks: Week[];
  series: Point[];
  /** One row per part of the day, Monday to Sunday in each. */
  rush_hours: number[][];
  delivery: { court: number; home: number };
  leaders: Leader[];
  orders: {
    total: number;
    by_status: Record<string, number>;
    by_payment: Record<string, number>;
    excluded: Record<"cancelled" | "needs_refund" | "refunded" | "partial_refund", Group>;
  };
  top_products: TopProduct[];
};
type StockRow = {
  sku: string;
  product: string;
  variant: string | null;
  selling: boolean;
  quantity: number;
  reserved: number;
  sellable: number;
  min_stock: number;
  low: boolean;
  moved_in: number;
  moved_out: number;
};
export type StockPage = { data: StockRow[]; current_page: number; last_page: number; total: number; low_count: number };

type Parcel = {
  id: number;
  code: string;
  customer_name: string;
  since: string;
  cancel_requested: boolean;
  items: number;
};
export type Delivery = {
  waiting: number;
  moving: number;
  next: Parcel[];
  shipping: (Parcel & { carrier: string | null; tracking_code: string | null })[];
};
export type Activity = {
  type: "order" | "stock" | "approval";
  action: string;
  at: string;
  actor: string | null;
  order: { id: number; code: string } | null;
  subject: string | null;
  quantity: number | null;
  note: string | null;
};
export type LowStock = {
  count: number;
  list: {
    sku: string;
    product: string;
    variant: string | null;
    thumbnail: string | null;
    category: string | null;
    sellable: number;
    min_stock: number;
  }[];
};
export type ApprovalBrief = {
  id: number;
  type: string;
  status: string;
  reason: string | null;
  name: string;
  submitter: string | null;
  at: string;
};
export type AdminStats = {
  role: "admin";
  today: { revenue: number; orders: number };
  yesterday: { revenue: number };
  month: { period: Period; revenue: Revenue; orders: number; series: Point[] };
  top_products: TopProduct[];
  orders: {
    new: number;
    awaiting_transfer: number;
    cancel_requests: number;
    late: number;
    needs_refund: number;
    unassigned: number;
    delivery: Delivery;
  };
  low_stock: LowStock;
  approvals: { pending: number; list: ApprovalBrief[] };
  activity: Activity[];
  can_sell: boolean;
};
export type StaffStats = {
  role: "staff";
  orders: {
    new: number;
    mine: number;
    awaiting_transfer: number;
    cancel_requests: number;
    late: number;
    delivery: Delivery;
  } | null;
  low_stock: LowStock | null;
  approvals: { pending: number; approved: number; rejected: number; list: ApprovalBrief[] } | null;
  activity: Activity[];
  can_sell: boolean;
};

export const fetchDashboard = async () =>
  (await api.get<{ data: AdminStats | StaffStats }>("/admin/dashboard/stats")).data.data;
export const fetchSales = async (range: Range) =>
  (await api.get<{ data: SalesReport }>(`/admin/reports/sales?${toQuery(range)}`)).data.data;
export const fetchStock = async (range: Range, low: boolean, page: number) =>
  (await api.get<StockPage>(`/admin/reports/stock?${toQuery({ ...range, low: low ? 1 : null, page })}`)).data;

export async function downloadCsv(type: ExportType, range: Range) {
  try {
    const { data } = await api.get<Blob>(`/admin/reports/export?${toQuery({ type, ...range })}`, {
      responseType: "blob",
      timeout: 120_000,
    });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(data);
    link.download = exportName(type, range);
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  } catch (error) {
    // The server explains a refusal in JSON, but a file request receives it as a Blob.
    if (isAxiosError(error) && error.response?.data instanceof Blob)
      error.response.data = await error.response.data
        .text()
        .then(JSON.parse)
        .catch(() => ({}));
    throw error;
  }
}
