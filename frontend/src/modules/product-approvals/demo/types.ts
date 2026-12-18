export type DemoRequest = {
  id: number;
  author: string;
  type: "create" | "update" | "deactivate";
  productId?: number;
  name: string;
  price: number;
  stock: number;
  reason: string;
  status: string;
  reviewNote?: string;
  oldName?: string;
  oldPrice?: number;
};
