export type DemoOrder = {
  id: number;
  code: string;
  customer: string;
  phone: string;
  total: number;
  status: string;
  paid: boolean;
  method: string;
  date: string;
  employeeId: number;
  stringing: boolean;
  userId?: number;
  subtotal?: number;
  shippingFee?: number;
  discount?: number;
  coupon?: string;
  address?: unknown;
  items?: {
    product_id: number;
    variant_id: number;
    product_name: string;
    quantity: number;
    unit_price: number;
  }[];
  stockReturned?: boolean;
  /** The customer's reason while a cancel request waits for an answer. */
  cancelRequest?: string;
};
