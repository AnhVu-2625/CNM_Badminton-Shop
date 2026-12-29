import { ArrowLeft, Banknote, CreditCard, Landmark, Lock, MapPin, Truck, WalletCards } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { money } from "../../../shared/ui/format";
import "../cart-checkout.css";
import { ProductIllustration } from "../../catalog/components/ProductIllustration";
import { CouponBox } from "../components/CouponBox";
import { DeliveryFields } from "../components/DeliveryFields";
import { Notice, PageSkeleton } from "../components/Notice";
import { OrderDone } from "../components/OrderDone";
import { Steps } from "../components/Steps";
import { Totals } from "../components/Totals";
import {
  fetchCheckout, newIdempotencyKey, placeOrder, toProblem,
  type ApiProblem, type CheckoutPreview, type PlacedOrder, type SavedAddress,
} from "../services/cartApi";
import {
  addressToForm, COURT, savedAddress, serverFieldErrors, validateDelivery,
  type DeliveryForm, type FieldErrors,
} from "../services/cartLogic";

const PAYMENT_ORDER = ["bank_transfer", "cod", "stripe"] as const;
const PAYMENTS = {
  bank_transfer: { icon: Landmark, title: "Chuyển khoản ngân hàng", text: "Nhận số tài khoản sau khi đặt. Shop xử lý đơn khi đã nhận tiền." },
  cod: { icon: Banknote, title: "Thanh toán khi nhận hàng (COD)", text: "Trả tiền mặt cho người giao hàng." },
  stripe: { icon: CreditCard, title: "Thẻ quốc tế", text: "Thẻ Visa, Mastercard qua trang thanh toán của Stripe." },
};
/** Shown so customers know they are not offered; the API has a single shipping method. */
const OTHER_SHIPPING = [
  { title: "Hỏa tốc 2 giờ", text: "Nhận hàng ngay trong ngày" },
  { title: "Nhận tại shop", text: "Đến cửa hàng lấy hàng" },
];

export function Checkout() {
  const [params] = useSearchParams();
  // The code the customer already applied in the cart.
  const cartCoupon = useRef(params.get("coupon") || undefined);
  const [preview, setPreview] = useState<CheckoutPreview | null>(null);
  const [form, setForm] = useState<DeliveryForm>({
    customer_name: "", customer_phone: "", customer_email: "", line1: "", ward: "", city: "",
  });
  const [court, setCourt] = useState(false);
  const [saveAddress, setSaveAddress] = useState(true);
  const [payment, setPayment] = useState("cod");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [problem, setProblem] = useState<ApiProblem | null>(null);
  const [busy, setBusy] = useState(false);
  const [order, setOrder] = useState<PlacedOrder | null>(null);
  // One key per visit: clicking twice or retrying after a lost connection returns the same order.
  const orderKey = useRef(newIdempotencyKey());
  const sending = useRef(false);

  const load = useCallback(async (couponCode?: string) => {
    setBusy(true);
    try {
      const next = await fetchCheckout(couponCode);
      setPreview(next);
      return next;
    } catch (e) {
      setProblem(toProblem(e));
    } finally {
      setBusy(false);
    }
  }, []);

  /** Fills the form from the address book, or clears the address for a new one. */
  const pickAddress = useCallback((address: SavedAddress | null) => {
    const { court: atCourt, ...fields } = address ? addressToForm(address) : { court: false, line1: "", ward: "", city: "" };
    setCourt(atCourt);
    setForm((f) => ({ ...f, ...fields }));
    setErrors({});
  }, []);

  const start = useCallback(async () => {
    setProblem(null);
    const first = await load(cartCoupon.current);
    if (!first) return;
    setForm((f) => ({
      ...f,
      customer_name: first.contact.name,
      customer_phone: first.contact.phone || "",
      customer_email: first.contact.email,
    }));
    if (first.addresses[0]) pickAddress(first.addresses[0]);
  }, [load, pickAddress]);
  useEffect(() => void start(), [start]);

  // Undefined once anything is edited: the order then carries the typed address instead.
  const saved = preview ? savedAddress(form, court, preview.addresses) : undefined;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!preview || sending.current) return;
    const found = validateDelivery(form, !!saved);
    setErrors(found);
    const firstBad = Object.keys(found)[0];
    if (firstBad) return document.getElementById(`checkout-${firstBad}`)?.focus();

    const couponCode = preview.coupon?.valid ? preview.coupon.code : undefined;
    sending.current = true;
    setBusy(true);
    setProblem(null);
    try {
      const placed = await placeOrder({
        ...(saved
          ? { address_id: saved.id }
          : {
              customer_name: form.customer_name.trim(),
              customer_phone: form.customer_phone,
              shipping_address: {
                line1: form.line1.trim(), line2: court ? COURT : null, ward: form.ward.trim(), city: form.city.trim(),
              },
              save_address: saveAddress,
            }),
        customer_email: form.customer_email.trim() || null,
        note: note.trim() || null,
        payment_method: payment,
        coupon_code: couponCode,
        expected_total: preview.cart.summary.total,
      }, orderKey.current);
      setOrder(placed);
      window.scrollTo(0, 0);
    } catch (e) {
      const failure = toProblem(e);
      setErrors(serverFieldErrors(failure.errors));
      // The cart, price or coupon moved: fetch the new numbers so the customer can review them.
      if (failure.status === 409 || failure.code === "COUPON_INVALID" || failure.code === "CART_EMPTY") await load(couponCode);
      setProblem(failure);
    } finally {
      sending.current = false;
      setBusy(false);
    }
  };

  if (order && preview) return <OrderDone order={order} buyer={preview.contact.name} lines={preview.cart.items} />;
  if (!preview)
    return problem ? (
      <Notice
        title="Chưa mở được trang đặt hàng"
        action={problem.status === 401 ? { label: "Đăng nhập", to: "/login?next=/checkout" } : { label: "Tải lại", onClick: start }}
      >
        {problem.message}
      </Notice>
    ) : (
      <PageSkeleton />
    );

  const { items, summary } = preview.cart;
  if (!items.length)
    return (
      <Notice title="Chưa có gì để đặt" action={{ label: "Xem sản phẩm", to: "/products" }}>
        Giỏ hàng đang trống. Thêm sản phẩm rồi quay lại đây.
      </Notice>
    );

  return (
    <div className="cc-page">
      <header className="cc-head">
        <div className="cc-head-back">
          <Link to="/cart" aria-label="Quay lại giỏ hàng"><ArrowLeft size={19} /></Link>
          <div>
            <h1>Thông tin đặt hàng</h1>
            <p>Điền địa chỉ nhận hàng, chọn hình thức vận chuyển và thanh toán.</p>
          </div>
        </div>
        <Steps current={2} />
      </header>
      <form className="cc-layout" onSubmit={submit} noValidate>
        <div className="cc-sections">
          <section>
            <div className="cc-section-head">
              <h2><MapPin size={20} /> Địa chỉ nhận hàng</h2>
              <div className="cc-places" role="group" aria-label="Nơi nhận hàng">
                <button type="button" aria-pressed={!court} onClick={() => setCourt(false)}>Nhà riêng</button>
                <button type="button" aria-pressed={court} onClick={() => setCourt(true)}>{COURT}</button>
              </div>
            </div>
            <DeliveryFields
              form={form}
              errors={errors}
              onChange={(name, value) => {
                setForm((f) => ({ ...f, [name]: value }));
                setErrors(({ [name]: _, ...rest }) => rest);
              }}
              addresses={preview.addresses}
              savedId={saved?.id ?? null}
              onPick={pickAddress}
              save={saveAddress}
              onSave={setSaveAddress}
            />
            <div className="cc-field cc-order-note">
              <label className="label" htmlFor="checkout-note">Ghi chú cho shop & shipper</label>
              <input
                id="checkout-note"
                className="input"
                maxLength={500}
                placeholder="Ví dụ: giao giờ hành chính"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>
          </section>
          <section>
            <h2><Truck size={20} /> Hình thức vận chuyển</h2>
            <div className="cc-ships">
              <label className="cc-ship">
                <input type="radio" name="shipping" checked readOnly />
                <strong>Giao tiêu chuẩn</strong>
                <span>Giao tận nơi theo địa chỉ ở trên</span>
                <b>{summary.shipping_fee ? money(summary.shipping_fee) : "Miễn phí"}</b>
              </label>
              {OTHER_SHIPPING.map(({ title, text }) => (
                <label key={title} className="cc-ship">
                  <input type="radio" name="shipping" disabled />
                  <strong>{title}</strong>
                  <span>{text}</span>
                  <b>Chưa hỗ trợ</b>
                </label>
              ))}
            </div>
          </section>
          <section>
            <h2><WalletCards size={20} /> Phương thức thanh toán</h2>
            <div className="cc-choices">
              {PAYMENT_ORDER.flatMap((id) => preview.payment_methods.find((method) => method.id === id) ?? []).map((method) => {
                const { icon: Icon, title, text } = PAYMENTS[method.id];
                return (
                  <label key={method.id} className="cc-choice">
                    <Icon size={24} />
                    <input
                      type="radio"
                      name="payment"
                      disabled={!method.available}
                      checked={payment === method.id}
                      onChange={() => setPayment(method.id)}
                    />
                    <span><strong>{title}</strong>{method.reason || text}</span>
                  </label>
                );
              })}
            </div>
          </section>
        </div>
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
                <div className="cc-thumb"><ProductIllustration product={line.variant.product} /></div>
                <span>
                  {line.variant.product.name} (x{line.quantity})
                  <small>{line.variant.name}</small>
                  {line.issue_message && <em className="cc-problem">{line.issue_message}</em>}
                </span>
                <span>{money(line.line_total)}</span>
              </li>
            ))}
          </ul>
          <details className="cc-code" open={!!preview.coupon}>
            <summary>Bạn có mã ưu đãi?</summary>
            <CouponBox coupon={preview.coupon} busy={busy} onApply={(code) => { setProblem(null); void load(code); }} />
          </details>
          <Totals summary={summary} label="Tổng thanh toán" couponCode={preview.coupon?.valid ? preview.coupon.code : undefined} />
          {problem && (
            <p className="cc-alert" role="alert">
              {problem.message}{" "}
              {problem.status === 401 && <Link to="/login?next=/checkout">Đăng nhập</Link>}
            </p>
          )}
          {summary.has_issues ? (
            <Link className="shop-button cc-go" to="/cart">Sửa giỏ hàng để tiếp tục</Link>
          ) : (
            <button type="submit" className="shop-button cc-go" disabled={busy}>
              <Lock size={17} /> {busy ? "Đang xử lý…" : "Hoàn tất đơn hàng"}
            </button>
          )}
          <p className="cc-hint cc-after">Shop sẽ xác nhận đơn trước khi giao.</p>
        </aside>
      </form>
    </div>
  );
}
