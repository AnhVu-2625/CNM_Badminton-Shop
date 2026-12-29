import type { ManagementState } from "../../../shared/demo/types";
import { demoProducts } from "../../catalog/demo/catalog";
export const seed = (): Pick<ManagementState, "products"> => ({
  products: demoProducts.map((p) => ({
    id: p.id,
    name: p.name,
    sku: p.sku,
    price: p.base_price,
    stock: (p.variants || []).reduce(
      (sum, v) => sum + (v.inventory?.quantity ?? 0),
      0,
    ),
    active: true,
    brand: p.brand?.name || "",
  })),
});
