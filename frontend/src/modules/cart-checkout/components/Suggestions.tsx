import { ArrowRight, ShoppingCart } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../../services/api";
import { money } from "../../../shared/ui/format";
import type { Product } from "../../../types/index";
import { ProductIllustration } from "../../catalog/components/ProductIllustration";
import { toProblem } from "../services/cartApi";
import { onlyVariant } from "../services/cartLogic";

/** Everything on sale, loaded once; the cart page picks from it again whenever the cart changes. */
export function useProducts(): Product[] {
  const [products, setProducts] = useState<Product[]>([]);
  useEffect(() => {
    let stale = false;
    api
      .get<{ data: Product[] }>("/products?per_page=50")
      .then((r) => !stale && setProducts(r.data.data))
      .catch(() => {}); // Suggestions are optional: the cart works without them.
    return () => { stale = true; };
  }, []);
  return products;
}

type CardProps = { product: Product; goesWith?: string; onAdd: (variantId: number) => Promise<void> };

function SuggestionCard({ product, goesWith, onAdd }: CardProps) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const variant = onlyVariant(product);
  const add = async () => {
    setBusy(true);
    setProblem("");
    try {
      await onAdd(variant!.id);
    } catch (e) {
      setProblem(toProblem(e).message);
    }
    setBusy(false);
  };

  return (
    <li className="cc-pick">
      <Link className="cc-thumb" to={`/products/${product.slug}`} tabIndex={-1} aria-hidden="true">
        <ProductIllustration product={product} />
      </Link>
      <div>
        <span className="cc-kind">{[product.brand?.name, product.category?.name].filter(Boolean).join(" • ")}</span>
        <Link className="cc-pick-name" to={`/products/${product.slug}`}>{product.name}</Link>
        {goesWith && <small>Dùng cùng {goesWith}</small>}
        <strong>{money(Number(product.base_price))}</strong>
        {problem && <em className="cc-problem" role="alert">{problem}</em>}
        {!variant ? (
          <Link className="cc-add" to={`/products/${product.slug}`}>Chọn phân loại</Link>
        ) : (
          <button type="button" className="cc-add" disabled={busy} onClick={add} aria-label={`Thêm ${product.name} vào giỏ`}>
            <ShoppingCart size={16} />
            {busy ? "Đang thêm…" : "Thêm vào giỏ"}
          </button>
        )}
      </div>
    </li>
  );
}

export function Accessories({ picks, onAdd }: { picks: { product: Product; goesWith: string }[]; onAdd: CardProps["onAdd"] }) {
  if (!picks.length) return null;
  return (
    <section className="cc-extras">
      <header>
        <h2>Mua kèm cho món trong giỏ</h2>
        <span>Giao chung kiện với đơn này</span>
      </header>
      <ul>{picks.map((pick) => <SuggestionCard key={pick.product.id} {...pick} onAdd={onAdd} />)}</ul>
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
        <Link to="/products">Xem thêm sản phẩm <ArrowRight size={16} /></Link>
      </header>
      <ul>{products.map((p) => <SuggestionCard key={p.id} product={p} onAdd={onAdd} />)}</ul>
    </section>
  );
}
