import { Link } from "react-router-dom";
import { FILTERS, STATUS_LABELS } from "../../orders/services/orderLogic";
import type { SalesReport } from "../services/reportApi";
import { PAYMENT_SHORT, percent } from "../services/reportLogic";

/** Orders placed in the period: a pillar per status, then how the customers chose to pay. */
export function OrderMix({
  orders,
  linkTo,
}: {
  orders: SalesReport["orders"];
  linkTo: (filter: Record<string, string>) => string;
}) {
  const statuses = Object.keys(STATUS_LABELS).filter(
    (status) => (FILTERS as readonly string[]).includes(status) || orders.by_status[status],
  );
  const most = Math.max(1, ...Object.values(orders.by_status));
  const payments = Object.entries(orders.by_payment);
  return (
    <section className="rp-card">
      <header>
        <div>
          <h2>Trạng thái & Cách thanh toán</h2>
          <p>Phân bổ các đơn khách đặt trong kỳ.</p>
        </div>
        <b className="rp-pill">{orders.total} đơn</b>
      </header>
      <ul className="rp-pillars">
        {statuses.map((status) => {
          const count = orders.by_status[status] ?? 0;
          return (
            <li key={status} className={count === most ? "is-top" : status === "completed" ? "is-done" : undefined}>
              <div>
                <b>{percent(count, orders.total)}</b>
                <i style={{ height: `calc((100% - 20px) * ${count / most})` }} />
              </div>
              <Link to={linkTo({ status })} aria-label={`${STATUS_LABELS[status]}: ${count} đơn`}>
                {STATUS_LABELS[status]}
              </Link>
            </li>
          );
        })}
      </ul>
      {payments.length > 0 ? (
        <div className="rp-mix">
          <p>
            <strong>Tỉ lệ cách thanh toán</strong>
            <span>{PAYMENT_SHORT[payments[0][0]] ?? payments[0][0]} dẫn đầu</span>
          </p>
          <div aria-hidden="true">
            {payments.map(([method, count]) => (
              <i key={method} style={{ flexGrow: count }} />
            ))}
          </div>
          <ul>
            {payments.map(([method, count]) => (
              <li key={method}>
                {PAYMENT_SHORT[method] ?? method} ({percent(count, orders.total)})
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="rp-empty">Không có đơn nào được đặt.</p>
      )}
    </section>
  );
}
