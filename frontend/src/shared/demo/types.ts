import type { DemoProduct } from "../../modules/catalog/demo/types";
import type { DemoOrder } from "../../modules/orders/demo/types";
import type { DemoRequest } from "../../modules/product-approvals/demo/types";
import type { DemoCoupon } from "../../modules/promotions/demo/types";
import type { DemoPerson } from "../../modules/user-management/demo/types";
export type DemoRole = "admin" | "employee";
export type ManagementState = {
  products: DemoProduct[];
  orders: DemoOrder[];
  requests: DemoRequest[];
  people: DemoPerson[];
  coupons: DemoCoupon[];
  logs: { id: number; text: string; actor: string; date: string }[];
};
