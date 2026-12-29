import { money } from "../../../shared/ui/format";
import type { Summary } from "../services/cartApi";

export function Totals({
  summary,
  couponCode,
  strings = 0,
  label = "Tổng cộng",
}: {
  summary: Pick<Summary, "subtotal" | "discount" | "shipping_fee" | "total">;
  couponCode?: string;
  /** Part of the subtotal spent on racket strings, shown on its own row. */
  strings?: number;
  label?: string;
}) {
  return (
    <dl className="cc-totals">
      <div>
        <dt>Tạm tính sản phẩm</dt>
        <dd>{money(summary.subtotal - strings)}</dd>
      </div>
      {strings > 0 && (
        <div>
          <dt>Cước vợt</dt>
          <dd>{money(strings)}</dd>
        </div>
      )}
      {summary.discount > 0 && (
        <div className="cc-discount">
          <dt>Giảm giá {couponCode}</dt>
          <dd>−{money(summary.discount)}</dd>
        </div>
      )}
      <div>
        <dt>Phí vận chuyển</dt>
        <dd className={summary.shipping_fee ? undefined : "cc-free"}>
          {summary.shipping_fee ? money(summary.shipping_fee) : "Miễn phí"}
        </dd>
      </div>
      <div className="cc-grand">
        <dt>{label}</dt>
        <dd>{money(summary.total)}</dd>
      </div>
    </dl>
  );
}
