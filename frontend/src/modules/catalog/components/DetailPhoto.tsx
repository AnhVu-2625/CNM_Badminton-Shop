import { useState } from "react";

import type { Product } from "../../../types/index";
import { largePhoto } from "../services/productPhoto";
import { ProductIllustration } from "./ProductIllustration";

/** The product photo in a fixed frame: the large file when there is one, otherwise the list photo. */
export function DetailPhoto({ product }: { product: Product }) {
  const [failed, setFailed] = useState("");
  const large = largePhoto(product.thumbnail);

  return (
    <div className="detail-photo">
      {large && failed !== large ? (
        <img src={large} alt={product.name} onError={() => setFailed(large)} />
      ) : (
        <ProductIllustration product={product} />
      )}
    </div>
  );
}
