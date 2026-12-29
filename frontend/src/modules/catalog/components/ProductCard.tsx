import { ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import "../../../shared/styles/storefront.css";
import { money } from "../../../shared/ui/format";
import type { Product } from "../../../types/index";
import { isSoldOut } from "../services/stock";
import { ProductIllustration } from "./ProductIllustration";
export function ModernProductCard({ p }: { p: Product }) {
  const soldOut = isSoldOut(p);
  return (
    <article className={soldOut ? "modern-product is-sold-out" : "modern-product"}>
      <Link to={"/products/" + p.slug} className="modern-product-visual">
        <span className="modern-product-tag">
          {soldOut ? "HẾT HÀNG" : p.is_featured ? "NỔI BẬT" : "SHOP & PLAY"}
        </span>
        <ProductIllustration product={p} />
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
            {soldOut ? "Hết hàng" : "Còn hàng"}
          </span>
        </div>
      </div>
    </article>
  );
}
