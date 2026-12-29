import { Minus, Plus, Search } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { money } from "../../../shared/ui/format";
import { ProductArt } from "../../catalog/components/Art";
import "../counter.css";
import { newIdempotencyKey, toProblem } from "../services/cartApi";
import { searchProducts, sell, type CounterMethod, type CounterOrder } from "../services/counterApi";
import {
  billTotal, cashSuggestions, lineLimit, parseMoney, quantityOf, refreshBill, setLine,
  type BillLine, type CounterProduct,
} from "../services/counterLogic";

const METHODS: [CounterMethod, string][] = [["pos_cash", "Tiền mặt"], ["pos_transfer", "Chuyển khoản"]];

/** Selling at the counter: pick products, take the money, and the order is finished. */
export function CounterSale() {
  const [search, setSearch] = useState("");
  const [products, setProducts] = useState<CounterProduct[] | null>(null);
  const [bill, setBill] = useState<BillLine[]>([]);
  const [customer, setCustomer] = useState({ customer_name: "", customer_phone: "" });
  const [method, setMethod] = useState<CounterMethod>("pos_cash");
  const [cash, setCash] = useState("");
  const [received, setReceived] = useState(false);
  const [problem, setProblem] = useState("");
  const [loadProblem, setLoadProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ order: CounterOrder; change: number } | null>(null);
  const key = useRef(newIdempotencyKey());
  const latest = useRef(0);

  const load = useCallback((text: string) => {
    const ticket = ++latest.current;
    searchProducts(text.trim())
      .then((found) => { if (ticket === latest.current) { setProducts(found); setLoadProblem(""); } })
      .catch((e) => { if (ticket === latest.current) setLoadProblem(toProblem(e).message); });
  }, []);
  useEffect(() => {
    const timer = setTimeout(() => load(search), search ? 300 : 0);
    return () => clearTimeout(timer);
  }, [search, load]);

  const total = billTotal(bill);
  const given = parseMoney(cash);
  /** Any change makes it a different sale, so a retry must not return an earlier order. */
  const change = (next: BillLine[] | ((now: BillLine[]) => BillLine[])) => {
    key.current = newIdempotencyKey();
    setBill(next);
    setReceived(false);
    setProblem("");
  };
  /** Reads the newest bill, so two quick taps both count. */
  const step = (product: CounterProduct, by: number) =>
    change((now) => setLine(now, product, Math.min(lineLimit(product), quantityOf(now, product.variant_id) + by)));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (method === "pos_cash" && cash && given < total) return setProblem(`Khách còn đưa thiếu ${money(total - given)}.`);
    if (method === "pos_transfer" && !received) return setProblem("Kiểm tra tiền đã vào tài khoản shop rồi đánh dấu xác nhận.");
    setBusy(true);
    setProblem("");
    try {
      const order = await sell(bill, { ...customer, payment_method: method, expected_total: total }, key.current);
      setDone({ order, change: method === "pos_cash" && given ? given - order.total : 0 });
    } catch (error) {
      const failure = toProblem(error);
      setProblem(failure.message);
      if (failure.status === 409) await catchUp(failure.message);
    } finally {
      setBusy(false);
    }
  };
  /** Prices or stock moved while the customer was at the counter. */
  const catchUp = async (message: string) => {
    try {
      const fresh = (await Promise.all(bill.map((line) => searchProducts(line.product.sku)))).flat();
      const updated = refreshBill(bill, fresh);
      change(updated.bill);
      setProblem(updated.changed.length ? `${message} Đã cập nhật: ${updated.changed.join(", ")}.` : message);
      load(search);
    } catch {
      // The refusal itself is already on screen.
    }
  };
  const restart = () => {
    change([]);
    setCustomer({ customer_name: "", customer_phone: "" });
    setCash("");
    setSearch("");
    setDone(null);
    load(""); // Stock went down with the sale.
  };

  if (done) return <Receipt {...done} onRestart={restart} />;
  return (
    <div className="cs-page">
      <header>
        <Link to="/admin">Tổng quan</Link>
        <h1>Tạo đơn tại quầy</h1>
        <p>Khách trả tiền và nhận hàng ngay. Đơn được ghi nhận hoàn thành và trừ kho.</p>
      </header>
      <div className="cs-layout">
        <section className="cs-card" aria-label="Chọn sản phẩm">
          <label className="cs-search">
            <Search size={16} aria-hidden="true" />
            <input type="search" autoFocus aria-label="Tìm sản phẩm" placeholder="Tên sản phẩm, phân loại hoặc mã SKU" value={search} onChange={(e) => setSearch(e.target.value)} />
          </label>
          {loadProblem && <p className="cs-alert" role="alert">{loadProblem} <button type="button" onClick={() => load(search)}>Tải lại</button></p>}
          {!products && !loadProblem && <p role="status">Đang tải sản phẩm…</p>}
          {products && !products.length && <p className="cs-empty">Không có sản phẩm nào khớp “{search}”.</p>}
          <ul className="cs-products">
            {products?.map((product) => {
              const added = quantityOf(bill, product.variant_id);
              return (
                <li key={product.variant_id}>
                  <button type="button" disabled={added >= lineLimit(product)} onClick={() => step(product, 1)}>
                    <span className="cs-photo">
                      <ProductArt product={{ name: product.name, thumbnail: product.thumbnail ?? undefined, category: { slug: product.category ?? "" }, specs: { color: "#0b6e76" } }} />
                    </span>
                    <span>
                      <strong>{product.name}</strong>
                      <small>{[product.variant, product.sku].filter(Boolean).join(" • ")}</small>
                      <small className={product.available ? undefined : "is-out"}>{product.available ? `Còn ${product.available}` : "Hết hàng"}{added > 0 && `, đã chọn ${added}`}</small>
                    </span>
                    <b>{money(product.price)}</b>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <form className="cs-card cs-bill" onSubmit={submit} noValidate>
          <h2>Đơn hàng</h2>
          {!bill.length && <p className="cs-empty">Chọn sản phẩm bên trái để thêm vào đơn.</p>}
          <ul>
            {bill.map(({ product, quantity }) => (
              <li key={product.variant_id}>
                <div><strong>{product.name}</strong><small>{[product.variant, money(product.price)].filter(Boolean).join(" • ")}</small></div>
                <div className="cs-stepper">
                  <button type="button" aria-label={`${quantity === 1 ? "Bỏ" : "Bớt"} ${product.name}`} onClick={() => step(product, -1)}><Minus size={16} /></button>
                  <span aria-live="polite">{quantity}</span>
                  <button type="button" aria-label={`Thêm ${product.name}`} disabled={quantity >= lineLimit(product)} onClick={() => step(product, 1)}><Plus size={16} /></button>
                </div>
                <b>{money(product.price * quantity)}</b>
              </li>
            ))}
          </ul>
          <div className="cs-fields">
            <label>Tên khách (nếu có)
              <input maxLength={120} placeholder="Khách lẻ" value={customer.customer_name} onChange={(e) => setCustomer({ ...customer, customer_name: e.target.value })} />
            </label>
            <label>Số điện thoại (nếu có)
              <input type="tel" inputMode="tel" maxLength={20} value={customer.customer_phone} onChange={(e) => setCustomer({ ...customer, customer_phone: e.target.value })} />
            </label>
          </div>
          <div className="cs-methods" role="group" aria-label="Cách thanh toán">
            {METHODS.map(([id, label]) => <button key={id} type="button" aria-pressed={method === id} onClick={() => { setMethod(id); setProblem(""); }}>{label}</button>)}
          </div>
          {method === "pos_cash" ? (
            <div className="cs-cash">
              <label>Khách đưa
                <input inputMode="numeric" placeholder={money(total)} value={cash && given.toLocaleString("vi-VN")} onChange={(e) => setCash(e.target.value.slice(0, 15))} />
              </label>
              <p>{cashSuggestions(total).map((amount) => <button key={amount} type="button" onClick={() => setCash(String(amount))}>{money(amount)}</button>)}</p>
              {given > total && <p className="cs-row"><span>Trả lại khách</span><strong>{money(given - total)}</strong></p>}
            </div>
          ) : (
            <label className="cs-check"><input type="checkbox" checked={received} onChange={(e) => setReceived(e.target.checked)} /> Tiền đã vào tài khoản của shop</label>
          )}
          <p className="cs-row cs-total"><span>Tổng cộng</span><strong>{money(total)}</strong></p>
          {problem && <p className="cs-alert" role="alert">{problem}</p>}
          <button type="submit" className="cs-submit" disabled={busy || !bill.length}>{busy ? "Đang tạo đơn…" : "Đã nhận tiền, tạo đơn"}</button>
        </form>
      </div>
    </div>
  );
}

function Receipt({ order, change, onRestart }: { order: CounterOrder; change: number; onRestart: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  return (
    <div className="cs-page">
      <section className="cs-card cs-receipt">
        <h1 ref={heading} tabIndex={-1}>Đã tạo đơn {order.code}</h1>
        <p>{order.customer_name}, {METHODS.find(([id]) => id === order.payment_method)?.[1].toLowerCase()}</p>
        <ul>
          {order.items.map((item) => (
            <li key={item.variant_id}><span>{item.product_name}{item.variant_name && ` (${item.variant_name})`} x{item.quantity}</span><b>{money(Number(item.line_total))}</b></li>
          ))}
        </ul>
        <p className="cs-row cs-total"><span>Tổng cộng</span><strong>{money(order.total)}</strong></p>
        {change > 0 && <p className="cs-row"><span>Trả lại khách</span><strong>{money(change)}</strong></p>}
        <div>
          <button type="button" className="cs-submit" onClick={onRestart}>Tạo đơn mới</button>
          <Link to={`/admin/orders/${order.id}`}>Xem đơn</Link>
        </div>
      </section>
    </div>
  );
}
