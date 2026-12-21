import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../../shared/auth/AuthProvider";
import { money } from "../../../shared/ui/format";
import "../cart-checkout.css";
import { CartLine } from "../components/CartLine";
import { Notice, PageSkeleton } from "../components/Notice";
import { ShippingRally } from "../components/ShippingRally";
import { Totals } from "../components/Totals";
import {
  addToCart, clearCart, fetchCart, removeLine, setQuantity, toProblem,
  type CartData, type CartLineData,
} from "../services/cartApi";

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
      for (const line of removed) next = await addToCart(line.variant_id, line.quantity);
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
      <>
        <Notice title="Giỏ hàng chưa có gì" action={{ label: "Xem sản phẩm", to: "/products" }}>
          Chọn vợt, giày hoặc ống cầu, món bạn thêm sẽ nằm ở đây.
        </Notice>
        {undoBar}
      </>
    );

  const { summary } = cart;
  const saving = working || Object.keys(drafts).length > 0;
  const canCheckout = !saving && !summary.has_issues;
  const next = user
    ? { label: "Đặt hàng", to: "/checkout" }
    : { label: "Đăng nhập để đặt hàng", to: "/login?next=/checkout" };
  const checkoutButton = canCheckout ? (
    <Link className="shop-button cc-go" to={next.to}>{next.label}</Link>
  ) : (
    <button type="button" className="shop-button cc-go" disabled>{saving ? "Đang cập nhật…" : next.label}</button>
  );

  return (
    <div className="cc-page">
      <header className="cc-head">
        <h1>Giỏ hàng</h1>
        <button type="button" className="cc-link" disabled={saving} onClick={() => change(clearCart, cart.items)}>
          Xóa tất cả
        </button>
      </header>
      {problem && <p className="cc-alert" role="alert">{problem}</p>}
      {undoBar}
      <div className="cc-layout">
        <ul className="cc-lines">
          {cart.items.map((line) => (
            <CartLine
              key={line.id}
              line={line}
              quantity={drafts[line.id] ?? line.quantity}
              error={lineErrors[line.id]}
              onQuantity={(quantity) => changeQuantity(line.id, quantity)}
              onRemove={() => remove(line)}
            />
          ))}
        </ul>
        <aside className="cc-summary" aria-label="Tóm tắt giỏ hàng" aria-busy={saving}>
          {summary.subtotal > 0 && (
            <>
              <ShippingRally summary={summary} />
              <Totals summary={summary} />
            </>
          )}
          {checkoutButton}
          <p className="cc-hint">
            {summary.has_issues
              ? "Xử lý các sản phẩm báo đỏ trước khi đặt hàng."
              : user
                ? "Nhập mã giảm giá ở bước tiếp theo."
                : "Giỏ hàng được giữ nguyên và chuyển vào tài khoản khi bạn đăng nhập."}
          </p>
          <Link className="cc-link" to="/products">Tiếp tục mua sắm</Link>
        </aside>
      </div>
      <div className="cc-bar">
        <span>
          Tổng cộng <strong>{money(summary.total)}</strong>
        </span>
        {checkoutButton}
      </div>
    </div>
  );
}
