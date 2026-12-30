import { ArrowUpRight } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import "../../../shared/styles/storefront.css";
import { money } from "../../../shared/ui/format";
import type { Product } from "../../../types/index";
import { ProductIllustration } from "./ProductIllustration";
export function ModernProductCard({ p }: { p: Product }) {
  const [imgFailed, setImgFailed] = useState(false);
  const variants = Array.isArray(p.variants) ? p.variants : [];
  const inStock = variants.some((v) => (v.inventory?.quantity || 0) > 0);
  const primaryPhoto =
    p.images?.find((img) => img.is_primary)?.path ||
    p.images?.[0]?.path ||
    p.thumbnail ||
    "";
  const showPhoto =
    Boolean(primaryPhoto) &&
    /^https?:\/\/|^\//.test(primaryPhoto) &&
    !imgFailed;

  return (
    <article className="modern-product">
      <Link to={"/products/" + p.slug} className="modern-product-visual">
        {p.is_featured && <span className="modern-product-tag">Nổi bật</span>}
        {showPhoto ? (
          <img
            src={primaryPhoto}
            loading="lazy"
            decoding="async"
            alt={p.name}
            style={{ maxHeight: "82%", maxWidth: "82%", objectFit: "contain" }}
            onError={() => setImgFailed(true)}
          />
        ) : (
          <ProductIllustration product={p} />
        )}
        <span className="product-arrow">
          <ArrowUpRight size={19} />
        </span>
      </Link>
      <div className="modern-product-info">
        <span className="modern-brand">
          {p.brand?.name || "BADMINTON SHOP"}
        </span>
        <Link to={"/products/" + p.slug}>
          <h3>{p.name}</h3>
        </Link>
        <span className="modern-category">{p.category?.name}</span>
        <div className="modern-product-price">
          <strong>{money(p.base_price)}</strong>
          <span>
            <span />{" "}
            {inStock
              ? "Còn hàng"
              : variants.length > 0
                ? "Tạm hết hàng"
                : "Xem chi tiết"}
          </span>
        </div>
      </div>
    </article>
  );
}
