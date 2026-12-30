import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { money } from "../../../shared/ui/format";
import type { CounterOrder } from "../services/counterApi";
import { COUNTER_METHODS } from "../services/counterLogic";

export function CounterReceipt({
  order,
  change,
  onRestart,
}: {
  order: CounterOrder;
  change: number;
  onRestart: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  const method = COUNTER_METHODS.find(([id]) => id === order.payment_method)?.[1].toLowerCase();
  return (
    <div className="cs-page">
      <section className="cs-card cs-receipt">
        <h1 ref={heading} tabIndex={-1}>
          Đã tạo đơn {order.code}
        </h1>
        <p>
          {order.customer_name}, {method}
        </p>
        <ul>
          {order.items.map((item) => (
            <li key={item.variant_id}>
              <span>
                {item.product_name}
                {item.variant_name && ` (${item.variant_name})`} x{item.quantity}
              </span>
              <b>{money(Number(item.line_total))}</b>
            </li>
          ))}
        </ul>
        <p className="cs-row cs-total">
          <span>Tổng cộng</span>
          <strong>{money(order.total)}</strong>
        </p>
        {change > 0 && (
          <p className="cs-row">
            <span>Trả lại khách</span>
            <strong>{money(change)}</strong>
          </p>
        )}
        <div>
          <button type="button" className="cs-submit" onClick={onRestart}>
            Tạo đơn mới
          </button>
          <Link to={`/admin/orders/${order.id}`}>Xem đơn</Link>
        </div>
      </section>
    </div>
  );
}
