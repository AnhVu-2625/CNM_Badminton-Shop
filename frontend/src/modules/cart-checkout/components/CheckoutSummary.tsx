import { Lock } from "lucide-react";
import { Link } from "react-router-dom";
import { money } from "../../../shared/ui/format";
import { ProductIllustration } from "../../catalog/components/ProductIllustration";
import type { ApiProblem, CheckoutPreview } from "../services/cartApi";
import { CouponBox } from "./CouponBox";
import { Offers } from "./Offers";
import { Totals } from "./Totals";

type Props = {
  preview: CheckoutPreview;
  problem: ApiProblem | null;
  busy: boolean;
  onCoupon: (code: string) => void;
};

/** What is being ordered and what it costs, with the button that places the order. Must be inside the form. */
export function CheckoutSummary({
  preview: {
    cart: { items, summary },
    coupon,
    offers,
  },
  problem,
  busy,
  onCoupon,
}: Props) {
  return (
    <aside className="cc-summary cc-receipt" aria-label="Đơn hàng của bạn" aria-busy={busy}>
      <header>
        <div>
          <h2>Đơn hàng ({summary.item_count} sản phẩm)</h2>
          {summary.free_shipping_remaining === 0 && <span>Đủ điều kiện miễn phí ship</span>}
        </div>
        <Link to="/cart">Sửa giỏ</Link>
      </header>
      <ul className="cc-mini">
        {items.map((line) => (
          <li key={line.id}>
            <div className="cc-thumb">
              <ProductIllustration product={line.variant.product} />
            </div>
            <span>
              {line.variant.product.name} (x{line.quantity})<small>{line.variant.name}</small>
              {line.issue_message && <em className="cc-problem">{line.issue_message}</em>}
            </span>
            <span>{money(line.line_total)}</span>
          </li>
        ))}
      </ul>
      <Offers
        offers={offers}
        applied={coupon?.valid ? coupon.code : null}
        busy={busy}
        autoOpen
        onApply={onCoupon}
        onExpire={() => onCoupon(coupon?.code ?? "")}
      />
      <details className="cc-code" open={!!coupon}>
        <summary>Bạn có mã ưu đãi?</summary>
        <CouponBox coupon={coupon} busy={busy} onApply={onCoupon} />
      </details>
      <Totals summary={summary} label="Tổng thanh toán" couponCode={coupon?.valid ? coupon.code : undefined} />
      {problem && (
        <p className="cc-alert" role="alert">
          {problem.message} {problem.status === 401 && <Link to="/login?next=/checkout">Đăng nhập</Link>}
        </p>
      )}
      {summary.has_issues ? (
        <Link className="shop-button cc-go" to="/cart">
          Sửa giỏ hàng để tiếp tục
        </Link>
      ) : (
        <button type="submit" className="shop-button cc-go" disabled={busy}>
          <Lock size={17} /> {busy ? "Đang xử lý…" : "Hoàn tất đơn hàng"}
        </button>
      )}
      <p className="cc-hint cc-after">Shop sẽ xác nhận đơn trước khi giao.</p>
    </aside>
  );
}
