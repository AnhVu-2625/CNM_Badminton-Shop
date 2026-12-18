import "../../../shared/styles/storefront.css";
import type { Product } from "../../../types/index";
import { ProductArt } from "./Art";
export function ProductIllustration({
  product,
  hero = false,
}: {
  product?: Product;
  hero?: boolean;
}) {
  return (
    <ProductArt
      hero={hero}
      product={
        product
          ? {
              ...product,
              specs: {
                ...product.specs,
                color: product.specs?.color || "#087E8B",
              },
            }
          : { specs: { color: "#B7E34B" } }
      }
    />
  );
}
