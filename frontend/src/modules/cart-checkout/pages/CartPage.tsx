import { useState } from "react";
import { ArrowRight, BadgeCheck, WalletCards } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "../../../shared/auth/AuthProvider";
import { money } from "../../../shared/ui/format";
import "../cart-checkout.css";
import { CartLine } from "../components/CartLine";
import { CouponBox } from "../components/CouponBox";
import { EmptyCart } from "../components/EmptyCart";
import { Notice, PageSkeleton } from "../components/Notice";
import { Offers } from "../components/Offers";
import { RemoveDialog } from "../components/RemoveDialog";
import { SelectionBar } from "../components/SelectionBar";
import { ShippingRally } from "../components/ShippingRally";
import { Steps } from "../components/Steps";
import { StringPicker } from "../components/StringPicker";
import { Accessories, AlsoLike, useProducts } from "../components/Suggestions";
import { Totals } from "../components/Totals";
import { UndoBar } from "../components/UndoBar";
import type { CartLineData } from "../services/cartApi";
import { canOrder, checkoutPath, isString, pickSuggestions, starterPicks, stringOptions } from "../services/cartLogic";
import { useCart } from "../services/useCart";
import { useCoupon } from "../services/useCoupon";
import { useSelection } from "../services/useSelection";

export function CartPage() {
  const { user } = useAuth();
  const isStaff = !!user && !user.roles.includes("CUSTOMER");
  const {
    cart,
    problem,
    setProblem,
    load,
    quantityOf,
    errorOf,
    changeQuantity,
    add,
    remove,
    removed,
    undo,
    working,
    saving,
  } = useCart(user?.id);
  const selection = useSelection(cart);
  /** Lines waiting for the customer to confirm that they can go. */
  const [removing, setRemoving] = useState<CartLineData[] | null>(null);
  const {
    coupon,
    offers,
    discounted,
    pricing,
    apply: applyCoupon,
    refresh: refreshOffers,
  } = useCoupon(selection.summary.subtotal, selection.variantIds, !!user && !isStaff, setProblem);
  const products = useProducts();

  if (isStaff)
    return (
      <Notice title="Tài khoản quản trị không mua hàng" action={{ label: "Về trang chủ", to: "/" }}>
        Đăng xuất rồi đăng nhập bằng tài khoản khách hàng để dùng giỏ hàng.
      </Notice>
    );
  if (!cart)
    return problem ? (
      <Notice title="Chưa tải được giỏ hàng" action={{ label: "Tải lại", onClick: load }}>
        {problem}
      </Notice>
    ) : (
      <PageSkeleton />
    );

  const undoBar = <UndoBar removed={removed} busy={working} onUndo={undo} />;
  if (!cart.items.length)
    return (
      <div className="cc-page cc-cart">
        <CartHeader hint="Các sản phẩm bạn chọn sẽ xuất hiện tại đây." />
        {problem && (
          <p className="cc-alert" role="alert">
            {problem}
          </p>
        )}
        {undoBar}
        <EmptyCart />
        <AlsoLike
          products={starterPicks(products)}
          onAdd={add}
          hint="Gợi ý vợt, giày và phụ kiện cho buổi tập tiếp theo."
        />
      </div>
    );

  const suggestions = pickSuggestions(
    products,
    cart.items.map((line) => line.variant.product),
  );
  const inCart = new Map(cart.items.map((line) => [line.variant_id, line.quantity]));
  const unavailable = cart.items.filter((line) => !canOrder(line));
  // The coupon preview knows the new total, the selected lines know whether they can be ordered.
  const summary = { ...selection.summary, ...discounted, has_issues: selection.summary.has_issues };
  const checkoutButton = (
    <CheckoutButton
      to={checkoutPath(selection.variantIds, coupon?.valid ? coupon.code : undefined)}
      count={summary.item_count}
      saving={saving}
      blocked={summary.has_issues || !selection.chosen.length}
    />
  );

  return (
    <div className="cc-page cc-cart">
      <CartHeader hint="Chọn cước cho vợt, chỉnh số lượng và thêm phụ kiện ra sân." />
      {summary.subtotal > 0 && summary.free_shipping_remaining === 0 && (
        <p className="cc-banner">
          <BadgeCheck size={19} />
          <span>
            Đơn hàng đã đủ điều kiện <strong>Miễn phí vận chuyển</strong>.
          </span>
          <b>Áp dụng cho đơn từ {money(summary.free_shipping_from)}</b>
        </p>
      )}
      {problem && (
        <p className="cc-alert" role="alert">
          {problem}
        </p>
      )}
      {undoBar}
      <div className="cc-layout">
        <div className="cc-main">
          <SelectionBar
            chosen={selection.chosen.length}
            total={selection.orderable.length}
            unavailable={unavailable.length}
            busy={saving}
            onAll={selection.chooseAll}
            onRemoveChosen={() => setRemoving(selection.chosen)}
            onRemoveUnavailable={() => setRemoving(unavailable)}
          />
          <ul className="cc-lines">
            {cart.items.map((line) => (
              <CartLine
                key={line.id}
                line={line}
                quantity={quantityOf(line)}
                error={errorOf(line)}
                onQuantity={(quantity) => changeQuantity(line.id, quantity)}
                onRemove={() => setRemoving([line])}
                chosen={selection.isChosen(line.variant_id)}
                onChoose={(on) => selection.choose(line.variant_id, on)}
              >
                {!line.stringing && line.variant.product.category?.slug === "vot-cau-long" && (
                  <StringPicker strings={stringOptions(products, line.variant.product)} inCart={inCart} onAdd={add} />
                )}
              </CartLine>
            ))}
          </ul>
          <button type="button" className="cc-link" disabled={saving} onClick={() => setRemoving(cart.items)}>
            Xóa tất cả
          </button>
          <Accessories picks={suggestions.accessories} onAdd={add} />
        </div>
        <aside className="cc-summary" aria-label="Tóm tắt giỏ hàng" aria-busy={saving || pricing}>
          <h2>Tóm tắt đơn hàng</h2>
          {summary.subtotal > 0 && (
            <>
              <ShippingRally summary={summary} />
              <Offers
                offers={offers}
                applied={coupon?.valid ? coupon.code : null}
                busy={pricing}
                onApply={applyCoupon}
                onExpire={refreshOffers}
              />
              <CouponBox coupon={coupon} busy={pricing} onApply={applyCoupon} />
              <Totals
                summary={summary}
                strings={stringsTotal(selection.chosen)}
                couponCode={discounted ? coupon?.code : undefined}
              />
            </>
          )}
          {checkoutButton}
          {!selection.chosen.length && <p className="cc-hint">Chọn ít nhất một sản phẩm để đặt hàng.</p>}
          {summary.has_issues && <p className="cc-hint">Xử lý các sản phẩm báo đỏ trước khi đặt hàng.</p>}
          <ul className="cc-promises">
            <li>
              <BadgeCheck size={16} /> Shop xác nhận đơn trước khi giao
            </li>
            <li>
              <WalletCards size={16} /> Có thể trả tiền khi nhận hàng (COD)
            </li>
          </ul>
          <Link className="cc-link" to="/products">
            Tiếp tục mua sắm
          </Link>
        </aside>
      </div>
      <AlsoLike products={suggestions.others} onAdd={add} hint="Gợi ý thêm vợt, giày và phụ kiện cầu lông." />
      {removing && (
        <RemoveDialog
          lines={removing}
          onClose={() => setRemoving(null)}
          onConfirm={() => {
            void remove(removing);
            setRemoving(null);
          }}
        />
      )}
      <div className="cc-bar">
        <span>
          Tổng cộng <strong>{money(summary.total)}</strong>
        </span>
        {checkoutButton}
      </div>
    </div>
  );
}

function CartHeader({ hint }: { hint: string }) {
  return (
    <header className="cc-head">
      <div>
        <h1>Giỏ hàng của bạn</h1>
        <p>{hint}</p>
      </div>
      <Steps current={1} />
    </header>
  );
}

/** Goes to checkout with the selected lines and the applied code. Disabled while a change is being saved or a line has a problem. */
function CheckoutButton({
  to,
  count,
  saving,
  blocked,
}: {
  to: string;
  count: number;
  saving: boolean;
  blocked: boolean;
}) {
  if (saving || blocked)
    return (
      <button type="button" className="shop-button cc-go" disabled>
        {saving ? "Đang cập nhật…" : "Tiến hành đặt hàng"}
      </button>
    );
  return (
    <Link className="shop-button cc-go" to={to}>
      Tiến hành đặt hàng ({count}) <ArrowRight size={18} />
    </Link>
  );
}

/** Part of the subtotal spent on racket strings. */
function stringsTotal(lines: CartLineData[]) {
  return lines
    .filter((line) => !line.issue && isString(line.variant.product))
    .reduce((sum, line) => sum + line.unit_price * line.quantity, 0);
}
