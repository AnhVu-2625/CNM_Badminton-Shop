import { useState } from "react";
import { money } from "../../../shared/ui/format";
import type { Leader } from "../services/reportApi";
import {
  change,
  leadersOf,
  percent,
  shortMoney,
  signedPercent,
  stockBadge,
  unitOf,
  type LeaderGroup,
} from "../services/reportLogic";
import { ProductPhoto } from "./ProductPhoto";

const TABS: [LeaderGroup, string][] = [
  ["all", "Tất cả"],
  ["gear", "Vợt & Giày"],
  ["other", "Cầu & Phụ kiện"],
];

/** Products that brought in the most money: the first gets the big card, the next three are rows. */
export function Ranking({ leaders, goods }: { leaders: Leader[]; goods: number }) {
  const [group, setGroup] = useState<LeaderGroup>("all");
  const [first, ...rest] = leadersOf(leaders, group);
  return (
    <section className="rp-ranking">
      <header>
        <div>
          <h2>Bảng xếp hạng Sản phẩm & Tồn kho</h2>
          <p>Top sản phẩm dẫn đầu tiền hàng (chưa trừ mã giảm giá) và cảnh báo nhập kho.</p>
        </div>
        <div className="rp-tabs" role="group" aria-label="Lọc nhóm sản phẩm">
          {TABS.map(([id, label]) => (
            <button key={id} type="button" aria-pressed={group === id} onClick={() => setGroup(id)}>
              {label}
              {id === "all" && ` (${leadersOf(leaders, id).length})`}
            </button>
          ))}
        </div>
      </header>
      {!first ? (
        <p className="rp-card rp-empty">Chưa có sản phẩm nào được bán.</p>
      ) : (
        <div>
          <article className="rp-mvp">
            <p>
              <b>#1 MVP Doanh thu</b>
              <code>{first.sku}</code>
            </p>
            <div>
              <ProductPhoto {...first} />
              <div>
                <h3>{first.name}</h3>
                <p>
                  Chiếm {percent(first.sales, goods)} tiền hàng trong kỳ, có trong {first.orders} đơn.
                </p>
              </div>
            </div>
            <dl>
              <div>
                <dt>Tiền hàng</dt>
                <dd title={money(first.sales)}>{shortMoney(first.sales)}</dd>
              </div>
              <div>
                <dt>Đã bán</dt>
                <dd>
                  {first.quantity} {unitOf(first.category)}
                </dd>
              </div>
              <div>
                <dt>Tồn kho</dt>
                <dd>{stockBadge(first.stock).text}</dd>
              </div>
            </dl>
          </article>
          {rest.length > 0 && (
            <ol start={2}>
              {rest.map((product, i) => {
                const growth = change(product.sales, product.previous_sales);
                const badge = stockBadge(product.stock);
                return (
                  <li key={`${product.product_id}-${product.name}`}>
                    <b>#{i + 2}</b>
                    <ProductPhoto {...product} />
                    <div>
                      <strong>{product.name}</strong>
                      <small>
                        {[
                          product.sku,
                          `${product.quantity} ${unitOf(product.category)} đã bán`,
                          growth !== null && signedPercent(growth),
                        ]
                          .filter(Boolean)
                          .join(" • ")}
                      </small>
                    </div>
                    <span>{money(product.sales)}</span>
                    <mark className={badge.low ? "is-low" : undefined}>{badge.text}</mark>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      )}
    </section>
  );
}
