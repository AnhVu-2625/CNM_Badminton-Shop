import { isAxiosError } from "axios";
export function problem(error: unknown) {
  return (
    (isAxiosError(error) && error.response?.data?.message) ||
    "Không thể kết nối. Vui lòng thử lại."
  );
}
export interface Named {
  id: number;
  name: string;
}
export interface Selection {
  variant_id: number;
  kg: number;
}
export interface Service extends Selection {
  name: string;
  fee: number;
  price: number;
  extra: number;
  sku: string;
}
export interface Racket extends Named {
  weight: number;
  balance: number;
  stiffness: number;
  max_kg: number;
  radar: number[];
  slug: string;
  reason: string;
  price: number;
}
