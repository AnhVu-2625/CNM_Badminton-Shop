import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { money } from "../../../shared/ui/format";
import { BillLines, CounterPayment } from "../components/CounterBill";
import { CounterProducts } from "../components/CounterProducts";
import { CounterReceipt } from "../components/CounterReceipt";
import "../counter.css";
import { newIdempotencyKey, toProblem } from "../services/cartApi";
import { searchProducts, sell, type CounterOrder } from "../services/counterApi";
import {
  billTotal,
  lineLimit,
  parseMoney,
  quantityOf,
  refreshBill,
  setLine,
  type BillLine,
  type CounterMethod,
  type CounterProduct,
} from "../services/counterLogic";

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
      .then((found) => {
        if (ticket === latest.current) {
          setProducts(found);
          setLoadProblem("");
        }
      })
      .catch((e) => {
        if (ticket === latest.current) setLoadProblem(toProblem(e).message);
      });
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
    if (method === "pos_cash" && cash && given < total)
      return setProblem(`Khách còn đưa thiếu ${money(total - given)}.`);
    if (method === "pos_transfer" && !received)
      return setProblem("Kiểm tra tiền đã vào tài khoản shop rồi đánh dấu xác nhận.");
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

  if (done) return <CounterReceipt {...done} onRestart={restart} />;
  return (
    <div className="cs-page">
      <header>
        <Link to="/admin">Tổng quan</Link>
        <h1>Tạo đơn tại quầy</h1>
        <p>Khách trả tiền và nhận hàng ngay. Đơn được ghi nhận hoàn thành và trừ kho.</p>
      </header>
      <div className="cs-layout">
        <CounterProducts
          products={products}
          bill={bill}
          search={search}
          onSearch={setSearch}
          problem={loadProblem}
          onRetry={() => load(search)}
          onPick={(product) => step(product, 1)}
        />

        <form className="cs-card cs-bill" onSubmit={submit} noValidate>
          <h2>Đơn hàng</h2>
          <BillLines bill={bill} onStep={step} />
          <div className="cs-fields">
            <label>
              Tên khách (nếu có)
              <input
                maxLength={120}
                placeholder="Khách lẻ"
                value={customer.customer_name}
                onChange={(e) => setCustomer({ ...customer, customer_name: e.target.value })}
              />
            </label>
            <label>
              Số điện thoại (nếu có)
              <input
                type="tel"
                inputMode="tel"
                maxLength={20}
                value={customer.customer_phone}
                onChange={(e) => setCustomer({ ...customer, customer_phone: e.target.value })}
              />
            </label>
          </div>
          <CounterPayment
            total={total}
            method={method}
            onMethod={(next) => {
              setMethod(next);
              setProblem("");
            }}
            cash={cash}
            onCash={setCash}
            received={received}
            onReceived={setReceived}
          />
          <p className="cs-row cs-total">
            <span>Tổng cộng</span>
            <strong>{money(total)}</strong>
          </p>
          {problem && (
            <p className="cs-alert" role="alert">
              {problem}
            </p>
          )}
          <button type="submit" className="cs-submit" disabled={busy || !bill.length}>
            {busy ? "Đang tạo đơn…" : "Đã nhận tiền, tạo đơn"}
          </button>
        </form>
      </div>
    </div>
  );
}
