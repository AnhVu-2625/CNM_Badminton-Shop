import { Link } from "react-router-dom";
import type { LowStock as Stock } from "../services/reportApi";
import { unitOf } from "../services/reportLogic";
import { ProductPhoto } from "./ProductPhoto";

export function LowStock({ stock }: { stock: Stock }) {
  return (
    <section className="rp-card rp-low">
      <header>
        <div>
          <h2>Cảnh báo tồn kho sắp hết</h2>
          <p>Các mã dưới ngưỡng an toàn cần nhập bổ sung.</p>
        </div>
        <Link className="rp-ghost is-filled" to="/admin/inventory">
          Xem kho
        </Link>
      </header>
      {!stock.count && <p className="rp-empty">Không có sản phẩm nào sắp hết.</p>}
      <ul>
        {stock.list.map((item) => (
          <li key={item.sku}>
            <ProductPhoto name={item.product} thumbnail={item.thumbnail} category={item.category} />
            <div>
              <strong>
                {item.product}
                {item.variant && ` (${item.variant})`}
              </strong>
              <code>{item.sku}</code>
            </div>
            {/* Half the safety level or less is the urgent colour. */}
            <mark
              className={item.sellable <= item.min_stock / 2 ? "is-red" : "is-amber"}
              title={`Mức tối thiểu ${item.min_stock}`}
            >
              {item.sellable > 0 ? `Còn ${item.sellable} ${unitOf(item.category)}` : "Hết hàng"}
            </mark>
          </li>
        ))}
      </ul>
      {stock.count > stock.list.length && (
        <p className="rp-lead">Và {stock.count - stock.list.length} mã khác trong kho.</p>
      )}
    </section>
  );
}
