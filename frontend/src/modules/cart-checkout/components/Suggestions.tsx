import { ArrowRight, ShoppingCart } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../../services/api";
import { money } from "../../../shared/ui/format";
import type { Product } from "../../../types/index";
import { ProductIllustration } from "../../catalog/components/ProductIllustration";
import { onlyVariant } from "../services/cartLogic";
import { useAdd } from "../services/useAdd";
import { VariantDialog } from "./VariantDialog";

/** Products to suggest, loaded once; the cart page picks from it again whenever the cart changes. */
export function useProducts(): Product[] {
  const [products, setProducts] = useState<Product[]>([]);
  useEffect(() => {
    let stale = false;
    // A page holds at most 50 products, so accessories get their own request: the cart needs all of them.
    Promise.all(["", "&category=phu-kien"].map((more) => api.get<{ data: Product[] }>(`/products?per_page=50${more}`)))
      .then(
        (pages) =>
          !stale && setProducts([...new Map(pages.flatMap((r) => r.data.data).map((p) => [p.id, p])).values()]),
      )
      .catch(() => {}); // Suggestions are optional: the cart works without them.
    return () => {
      stale = true;
    };
  }, []);
  return products;
}

type CardProps = { product: Product; goesWith?: string; onAdd: (variantId: number) => Promise<void> };

function SuggestionCard({ product, goesWith, onAdd }: CardProps) {
  const { add, busy, problem } = useAdd(onAdd);
  const [choosing, setChoosing] = useState(false);
  const variant = onlyVariant(product);

  return (
    <li className="cc-pick" title={goesWith && `Dùng cùng ${goesWith}`}>
      <Link className="cc-thumb" to={`/products/${product.slug}`} tabIndex={-1} aria-hidden="true">
        <ProductIllustration product={product} />
      </Link>
      <div>
        {!goesWith && (
          <span className="cc-kind">
            {[product.brand?.name.toUpperCase(), product.category?.name].filter(Boolean).join(" • ")}
          </span>
        )}
        <Link className="cc-pick-name" to={`/products/${product.slug}`}>
          {product.name}
        </Link>
        <strong>{money(Number(product.base_price))}</strong>
        {problem && (
          <em className="cc-problem" role="alert">
            {problem}
          </em>
        )}
        {!variant ? (
          <button type="button" className="cc-add" onClick={() => setChoosing(true)}>
            Chọn phân loại
          </button>
        ) : (
          <button
            type="button"
            className="cc-add"
            disabled={busy}
            onClick={() => add(variant.id)}
            aria-label={`Thêm ${product.name} vào giỏ`}
          >
            <ShoppingCart size={16} />
            {busy ? "Đang thêm…" : "Thêm vào giỏ"}
          </button>
        )}
        {choosing && <VariantDialog product={product} onAdd={onAdd} onClose={() => setChoosing(false)} />}
      </div>
    </li>
  );
}

export function Accessories({
  picks,
  onAdd,
}: {
  picks: { product: Product; goesWith: string }[];
  onAdd: CardProps["onAdd"];
}) {
  if (!picks.length) return null;
  return (
    <section className="cc-extras">
      <header>
        <h2>Phụ kiện mua thêm cho buổi tập</h2>
        <span>Giao chung kiện, không phát sinh phí ship</span>
      </header>
      <ul>
        {picks.map((pick) => (
          <SuggestionCard key={pick.product.id} {...pick} onAdd={onAdd} />
        ))}
      </ul>
    </section>
  );
}

export function AlsoLike({ products, onAdd, hint }: { products: Product[]; onAdd: CardProps["onAdd"]; hint: string }) {
  if (!products.length) return null;
  return (
    <section className="cc-also">
      <header>
        <div>
          <h2>Có thể bạn cũng thích</h2>
          <span>{hint}</span>
        </div>
        <Link to="/products">
          Xem thêm sản phẩm <ArrowRight size={16} />
        </Link>
      </header>
      <ul>
        {products.map((p) => (
          <SuggestionCard key={p.id} product={p} onAdd={onAdd} />
        ))}
      </ul>
    </section>
  );
}
