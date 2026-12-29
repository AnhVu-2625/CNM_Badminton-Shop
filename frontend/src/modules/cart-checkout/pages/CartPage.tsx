import { ArrowRight, BadgeCheck, ShoppingCart, WalletCards } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../../shared/auth/AuthProvider";
import { money } from "../../../shared/ui/format";
import "../cart-checkout.css";
import { CartLine } from "../components/CartLine";
import { CouponBox } from "../components/CouponBox";
import { Notice, PageSkeleton } from "../components/Notice";
import { ShippingRally } from "../components/ShippingRally";
import { Steps } from "../components/Steps";
import { Accessories, AlsoLike, useProducts } from "../components/Suggestions";
import { StringPicker } from "../components/StringPicker";
import { Totals } from "../components/Totals";
import {
  addToCart, clearCart, fetchCart, fetchCheckout, removeLine, setQuantity, toProblem,
  type CartData, type CartLineData, type CheckoutPreview,
} from "../services/cartApi";
import { isString, pickSuggestions, starterPicks, stringOptions } from "../services/cartLogic";

const SAVE_DELAY = 350;

export function CartPage() {
  const { user } = useAuth();
  const isStaff = !!user && !user.roles.includes("CUSTOMER");
  const [cart, setCart] = useState<CartData | null>(null);
  const [problem, setProblem] = useState("");
  // Quantities the customer chose that the server has not confirmed yet.
  const [drafts, setDrafts] = useState<Record<number, number>>({});
  const [lineErrors, setLineErrors] = useState<Record<number, string>>({});
  const [removed, setRemoved] = useState<CartLineData[]>([]);
  const [working, setWorking] = useState(false);
  const [couponCode, setCouponCode] = useState("");
  const [priced, setPriced] = useState<CheckoutPreview | null>(null);
  const [pricing, setPricing] = useState(false);
  // Quantity changes still waiting for the customer to stop clicking.
  const waiting = useRef(new Map<number, { timer: number; quantity: number }>());
  const latest = useRef(0);

  /** Runs a cart request; an older response never overwrites a newer one. */
  const run = useCallback(async (request: () => Promise<CartData>) => {
    const ticket = ++latest.current;
    const next = await request();
    if (ticket === latest.current) setCart(next);
  }, []);

  const load = useCallback(() => {
    setProblem("");
    run(fetchCart).catch((e) => setProblem(toProblem(e).message));
  }, [run]);

  useEffect(load, [load, user?.id]);
  useEffect(() => {
    const pending = waiting.current;
    return () => {
      // Leaving right after a click must not lose the change: save it now instead of dropping it.
      pending.forEach(({ timer, quantity }, id) => {
        clearTimeout(timer);
        setQuantity(id, quantity).catch(() => {});
      });
      pending.clear();
    };
  }, []);

  // The server prices the coupon again whenever the cart changes.
  const subtotal = cart?.summary.subtotal ?? 0;
  useEffect(() => {
    if (!couponCode || !subtotal) return;
    let stale = false;
    setPricing(true);
    fetchCheckout(couponCode)
      .then((next) => !stale && setPriced(next))
      .catch((e) => !stale && setProblem(toProblem(e).message))
      .finally(() => !stale && setPricing(false));
    return () => { stale = true; };
  }, [couponCode, subtotal]);
  const applyCoupon = (code: string) => {
    setProblem("");
    setPriced(null);
    setPricing(false);
    setCouponCode(code);
  };

  const products = useProducts();
  const addSuggestion = (variantId: number) => run(() => addToCart(variantId, 1));

  const changeQuantity = (id: number, quantity: number) => {
    setDrafts((all) => ({ ...all, [id]: quantity }));
    setLineErrors(({ [id]: _, ...rest }) => rest);
    clearTimeout(waiting.current.get(id)?.timer);
    const timer = window.setTimeout(async () => {
      waiting.current.delete(id);
      try {
        await run(() => setQuantity(id, quantity));
      } catch (e) {
        setLineErrors((all) => ({ ...all, [id]: toProblem(e).message }));
        await run(fetchCart).catch(() => {});
      }
      // Keep the draft if the customer has clicked again meanwhile.
      setDrafts((all) => {
        if (all[id] !== quantity) return all;
        const { [id]: _, ...rest } = all;
        return rest;
      });
    }, SAVE_DELAY);
    waiting.current.set(id, { timer, quantity });
  };

  const change = async (request: () => Promise<CartData>, undo: CartLineData[]) => {
    setWorking(true);
    setProblem("");
    try {
      await run(request);
      setRemoved(undo);
    } catch (e) {
      setProblem(toProblem(e).message);
    }
    setWorking(false);
  };
  const remove = (line: CartLineData) => {
    clearTimeout(waiting.current.get(line.id)?.timer);
    waiting.current.delete(line.id);
    setDrafts(({ [line.id]: _, ...rest }) => rest);
    void change(() => removeLine(line.id), [line]);
  };
  const undo = () =>
    change(async () => {
      let next = cart!;
      for (const line of removed) next = await addToCart(line.variant_id, line.quantity, line.stringing);
      return next;
    }, []);

  if (isStaff)
    return (
      <Notice title="Tài khoản quản trị không mua hàng" action={{ label: "Về trang chủ", to: "/" }}>
        Đăng xuất rồi đăng nhập bằng tài khoản khách hàng để dùng giỏ hàng.
      </Notice>
    );
  if (!cart)
    return problem ? (
      <Notice title="Chưa tải được giỏ hàng" action={{ label: "Tải lại", onClick: load }}>{problem}</Notice>
    ) : (
      <PageSkeleton />
    );

  const undoBar = removed.length > 0 && (
    <div className="cc-undo" role="status">
      <span>
        Đã bỏ {removed.length === 1 ? removed[0].variant.product.name : `${removed.length} sản phẩm`} khỏi giỏ.
      </span>
      {removed.some((line) => !line.issue) && (
        <button type="button" disabled={working} onClick={undo}>Hoàn tác</button>
      )}
    </div>
  );

  if (!cart.items.length)
    return (
      <div className="cc-page cc-cart">
        <header className="cc-head">
          <div>
            <h1>Giỏ hàng của bạn</h1>
            <p>Các sản phẩm bạn chọn sẽ xuất hiện tại đây.</p>
          </div>
          <Steps current={1} />
        </header>
        {problem && <p className="cc-alert" role="alert">{problem}</p>}
        {undoBar}
        <section className="cc-empty">
          <span><ShoppingCart size={38} /></span>
          <h2>Giỏ hàng của bạn đang trống</h2>
          <p>Khám phá vợt, giày và phụ kiện cầu lông để bắt đầu mua sắm.</p>
          <Link className="shop-button" to="/products">Khám phá sản phẩm <ArrowRight size={18} /></Link>
        </section>
        <AlsoLike
          products={starterPicks(products)}
          onAdd={addSuggestion}
          hint="Gợi ý vợt, giày và phụ kiện cho buổi tập tiếp theo."
        />
      </div>
    );

  const suggestions = pickSuggestions(products, cart.items.map((line) => line.variant.product));
  const inCart = new Map(cart.items.map((line) => [line.variant_id, line.quantity]));
  // A preview of an older cart must not show its totals next to the current lines.
  const coupon = couponCode ? (priced?.coupon ?? null) : null;
  const discounted = coupon?.valid && priced?.cart.summary.subtotal === subtotal;
  const summary = discounted ? { ...priced!.cart.summary, has_issues: cart.summary.has_issues } : cart.summary;
  const strings = cart.items
    .filter((line) => !line.issue && isString(line.variant.product))
    .reduce((sum, line) => sum + line.unit_price * line.quantity, 0);
  const checkoutUrl = coupon?.valid ? `/checkout?coupon=${encodeURIComponent(coupon.code)}` : "/checkout";
  const saving = working || Object.keys(drafts).length > 0;
  const canCheckout = !saving && !summary.has_issues;
  const checkoutButton = canCheckout ? (
    <Link className="shop-button cc-go" to={checkoutUrl}>Tiến hành đặt hàng <ArrowRight size={18} /></Link>
  ) : (
    <button type="button" className="shop-button cc-go" disabled>{saving ? "Đang cập nhật…" : "Tiến hành đặt hàng"}</button>
  );

  return (
    <div className="cc-page cc-cart">
      <header className="cc-head">
        <div>
          <h1>Giỏ hàng của bạn</h1>
          <p>Chọn cước cho vợt, chỉnh số lượng và thêm phụ kiện ra sân.</p>
        </div>
        <Steps current={1} />
      </header>
      {subtotal > 0 && summary.free_shipping_remaining === 0 && (
        <p className="cc-banner">
          <BadgeCheck size={19} />
          <span>Đơn hàng đã đủ điều kiện <strong>Miễn phí vận chuyển</strong>.</span>
          <b>Áp dụng cho đơn từ {money(summary.free_shipping_from)}</b>
        </p>
      )}
      {problem && <p className="cc-alert" role="alert">{problem}</p>}
      {undoBar}
      <div className="cc-layout">
        <div className="cc-main">
        <ul className="cc-lines">
          {cart.items.map((line) => (
            <CartLine
              key={line.id}
              line={line}
              quantity={drafts[line.id] ?? line.quantity}
              error={lineErrors[line.id]}
              onQuantity={(quantity) => changeQuantity(line.id, quantity)}
              onRemove={() => remove(line)}
            >
              {!line.stringing && line.variant.product.category?.slug === "vot-cau-long" && (
                <StringPicker strings={stringOptions(products, line.variant.product)} inCart={inCart} onAdd={addSuggestion} />
              )}
            </CartLine>
          ))}
        </ul>
        <button type="button" className="cc-link" disabled={saving} onClick={() => change(clearCart, cart.items)}>
          Xóa tất cả
        </button>
        <Accessories picks={suggestions.accessories} onAdd={addSuggestion} />
        </div>
        <aside className="cc-summary" aria-label="Tóm tắt giỏ hàng" aria-busy={saving || pricing}>
          <h2>Tóm tắt đơn hàng</h2>
          {summary.subtotal > 0 && (
            <>
              <ShippingRally summary={summary} />
              <CouponBox coupon={coupon} busy={pricing} onApply={applyCoupon} />
              <Totals summary={summary} strings={strings} couponCode={discounted ? coupon!.code : undefined} />
            </>
          )}
          {checkoutButton}
          {summary.has_issues && <p className="cc-hint">Xử lý các sản phẩm báo đỏ trước khi đặt hàng.</p>}
          <ul className="cc-promises">
            <li><BadgeCheck size={16} /> Shop xác nhận đơn trước khi giao</li>
            <li><WalletCards size={16} /> Có thể trả tiền khi nhận hàng (COD)</li>
          </ul>
          <Link className="cc-link" to="/products">Tiếp tục mua sắm</Link>
        </aside>
      </div>
      <AlsoLike products={suggestions.others} onAdd={addSuggestion} hint="Gợi ý thêm vợt, giày và phụ kiện cầu lông." />
      <div className="cc-bar">
        <span>
          Tổng cộng <strong>{money(summary.total)}</strong>
        </span>
        {checkoutButton}
      </div>
    </div>
  );
}
