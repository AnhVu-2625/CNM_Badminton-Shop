import { Search } from "lucide-react";
import { money } from "../../../shared/ui/format";
import { ProductArt } from "../../catalog/components/Art";
import { lineLimit, quantityOf, type BillLine, type CounterProduct } from "../services/counterLogic";

type Props = {
  products: CounterProduct[] | null;
  bill: BillLine[];
  search: string;
  onSearch: (text: string) => void;
  problem: string;
  onRetry: () => void;
  onPick: (product: CounterProduct) => void;
};

/** Search box and the products that match. One tap puts one on the bill. */
export function CounterProducts({ products, bill, search, onSearch, problem, onRetry, onPick }: Props) {
  return (
    <section className="cs-card" aria-label="Chọn sản phẩm">
      <label className="cs-search">
        <Search size={16} aria-hidden="true" />
        <input
          type="search"
          autoFocus
          aria-label="Tìm sản phẩm"
          placeholder="Tên sản phẩm, phân loại hoặc mã SKU"
          value={search}
          onChange={(e) => onSearch(e.target.value)}
        />
      </label>
      {problem && (
        <p className="cs-alert" role="alert">
          {problem}{" "}
          <button type="button" onClick={onRetry}>
            Tải lại
          </button>
        </p>
      )}
      {!products && !problem && <p role="status">Đang tải sản phẩm…</p>}
      {products && !products.length && <p className="cs-empty">Không có sản phẩm nào khớp “{search}”.</p>}
      <ul className="cs-products">
        {products?.map((product) => (
          <ProductButton
            key={product.variant_id}
            product={product}
            added={quantityOf(bill, product.variant_id)}
            onPick={onPick}
          />
        ))}
      </ul>
    </section>
  );
}

function ProductButton({
  product,
  added,
  onPick,
}: {
  product: CounterProduct;
  added: number;
  onPick: Props["onPick"];
}) {
  const { name, thumbnail, category, available } = product;
  const picture = {
    name,
    thumbnail: thumbnail ?? undefined,
    category: { slug: category ?? "" },
    specs: { color: "#0b6e76" },
  };
  return (
    <li>
      <button type="button" disabled={added >= lineLimit(product)} onClick={() => onPick(product)}>
        <span className="cs-photo">
          <ProductArt product={picture} />
        </span>
        <span>
          <strong>{name}</strong>
          <small>{[product.variant, product.sku].filter(Boolean).join(" • ")}</small>
          <small className={available ? undefined : "is-out"}>
            {available ? `Còn ${available}` : "Hết hàng"}
            {added > 0 && `, đã chọn ${added}`}
          </small>
        </span>
        <b>{money(product.price)}</b>
      </button>
    </li>
  );
}
