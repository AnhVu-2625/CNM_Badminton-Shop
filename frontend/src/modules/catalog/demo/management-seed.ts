import type { ManagementState } from "../../../shared/demo/types";
import { demoProducts } from "../../catalog/demo/catalog";
export const seed = (): Pick<ManagementState, "products"> => ({
  products: demoProducts.map((p, i) => ({
    id: p.id,
    name: p.name,
    sku: p.sku,
    price: p.base_price,
    stock: [18, 4, 12, 25, 3, 15, 36, 22, 40, 60, 9, 6][i],
    active: true,
    brand: p.brand?.name || "",
  })),
});
