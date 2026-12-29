import { Link } from "react-router-dom";
import { money } from "../../../shared/ui/format";
import type { Revenue, SalesReport } from "../services/reportApi";
import { Panel } from "./ReportParts";

/** How the revenue adds up, and what it leaves out. */
export function RevenueFormula({ revenue }: { revenue: Revenue }) {
  return (
    <Panel title="Cách tính doanh thu">
      <dl className="rp-sum">
        <div>
          <dt>Tiền hàng</dt>
          <dd>{money(revenue.goods)}</dd>
        </div>
        <div>
          <dt>Giảm giá</dt>
          <dd>
            {revenue.discount ? "−" : ""}
            {money(revenue.discount)}
          </dd>
        </div>
        <div>
          <dt>Phí giao hàng</dt>
          <dd>{money(revenue.shipping)}</dd>
        </div>
        <div className="is-total">
          <dt>Doanh thu</dt>
          <dd>{money(revenue.total)}</dd>
        </div>
      </dl>
      <p className="rp-note">
        Gồm đơn đã hoàn thành và đã thanh toán, tính theo ngày hoàn thành. Không gồm đơn hủy, đơn hoàn tiền. Doanh thu
        không phải lợi nhuận vì shop chưa quản lý giá vốn.
      </p>
    </Panel>
  );
}

type RefundProps = { excluded: SalesReport["orders"]["excluded"]; refundsUrl: string };

/** Money that was given back or still has to be. Nothing is shown when there is none. */
export function RefundNotes({ excluded: { needs_refund, refunded, partial_refund }, refundsUrl }: RefundProps) {
  if (!needs_refund.orders && !refunded.orders && !partial_refund.orders) return null;
  return (
    <div className="rp-refunds">
      {needs_refund.orders > 0 && (
        <p className="rp-note rp-warn">
          <Link to={refundsUrl}>{needs_refund.orders} đơn đã hủy nhưng chưa hoàn tiền</Link>:{" "}
          {money(needs_refund.total)}.
        </p>
      )}
      {refunded.orders > 0 && (
        <p className="rp-note">
          {refunded.orders} đơn đã hoàn tiền: {money(refunded.total)}.
        </p>
      )}
      {partial_refund.orders > 0 && (
        <p className="rp-note rp-warn">
          {partial_refund.orders} đơn hoàn một phần, tổng {money(partial_refund.total)}, chưa tính vào doanh thu. Cần
          đối soát với Stripe.
        </p>
      )}
    </div>
  );
}
