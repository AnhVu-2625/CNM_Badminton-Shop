import { money } from "../../../shared/ui/format";
import type { TopProduct } from "../services/reportApi";

/** Best sellers: the first one gets the big card, the rest are rows. Ordered by units sold, as the API returns them. */
export function Ranking({ products }: { products: TopProduct[] }) {
  const [first, ...rest] = products;
  return (
    <section className="rp-ranking">
      <header>
        <h2>Bảng xếp hạng sản phẩm</h2>
        <p>Xếp theo số lượng bán trong kỳ. Tiền hàng chưa trừ mã giảm giá.</p>
      </header>
      {!first ? <p className="rp-panel rp-empty">Chưa có sản phẩm nào được bán.</p> : (
        <div>
          <article className="rp-mvp">
            <b>#1 bán chạy</b>
            <h3>{first.name}</h3>
            <dl>
              <div><dt>Tiền hàng</dt><dd>{money(first.sales)}</dd></div>
              <div><dt>Đã bán</dt><dd>{first.quantity}</dd></div>
              <div><dt>Số đơn</dt><dd>{first.orders}</dd></div>
            </dl>
          </article>
          {rest.length > 0 && (
            <ol start={2}>
              {rest.map((product, i) => (
                <li key={`${product.product_id}-${product.name}`}>
                  <b>#{i + 2}</b>
                  <div><strong>{product.name}</strong><small>{product.quantity} đã bán trong {product.orders} đơn</small></div>
                  <span>{money(product.sales)}</span>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </section>
  );
}
