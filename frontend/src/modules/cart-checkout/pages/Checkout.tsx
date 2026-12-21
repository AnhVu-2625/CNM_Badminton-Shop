import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { money } from "../../../shared/ui/format";
import "../cart-checkout.css";
import { BankTransferGuide } from "../components/BankTransferGuide";
import { CouponBox } from "../components/CouponBox";
import { DeliveryFields } from "../components/DeliveryFields";
import { Notice, PageSkeleton } from "../components/Notice";
import { Totals } from "../components/Totals";
import {
  fetchCheckout, newIdempotencyKey, placeOrder, toProblem,
  type ApiProblem, type CheckoutPreview, type PlacedOrder,
} from "../services/cartApi";
import { serverFieldErrors, validateDelivery, type DeliveryForm, type FieldErrors } from "../services/cartLogic";

const PAYMENT_LABELS = {
  cod: ["Tiền mặt khi nhận hàng", "Trả tiền mặt cho người giao hàng."],
  bank_transfer: ["Chuyển khoản ngân hàng", "Nhận số tài khoản sau khi đặt. Shop xử lý đơn khi đã nhận tiền."],
  stripe: ["Thẻ ngân hàng", "Thẻ Visa, Mastercard qua trang thanh toán của Stripe."],
};

export function Checkout() {
  const [preview, setPreview] = useState<CheckoutPreview | null>(null);
  const [form, setForm] = useState<DeliveryForm>({
    customer_name: "", customer_phone: "", customer_email: "", line1: "", ward: "", city: "",
  });
  const [addressId, setAddressId] = useState<number | null>(null);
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

  const start = useCallback(async () => {
    setProblem(null);
    const first = await load();
    if (!first) return;
    setAddressId(first.addresses[0]?.id ?? null);
    setForm((f) => ({
      ...f,
      customer_name: first.contact.name,
      customer_phone: first.contact.phone || "",
      customer_email: first.contact.email,
    }));
  }, [load]);
  useEffect(() => void start(), [start]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!preview || sending.current) return;
    const found = validateDelivery(form, addressId !== null);
    setErrors(found);
    const firstBad = Object.keys(found)[0];
    if (firstBad) return document.getElementById(`checkout-${firstBad}`)?.focus();

    const couponCode = preview.coupon?.valid ? preview.coupon.code : undefined;
    sending.current = true;
    setBusy(true);
    setProblem(null);
    try {
      const placed = await placeOrder({
        ...(addressId !== null
          ? { address_id: addressId }
          : {
              customer_name: form.customer_name.trim(),
              customer_phone: form.customer_phone,
              shipping_address: { line1: form.line1.trim(), ward: form.ward.trim(), city: form.city.trim() },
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

  if (order)
    return (
      <div className="cc-page cc-done">
        <h1>Đặt hàng thành công</h1>
        <p>
          Mã đơn <strong>{order.code}</strong>, giao đến {order.customer_name}.{" "}
          {order.payment_method === "cod"
            ? <>Chuẩn bị <strong>{money(order.total)}</strong> khi nhận hàng.</>
            : <>Đơn đang chờ thanh toán <strong>{money(order.total)}</strong>.</>}
        </p>
        {order.bank_transfer && <BankTransferGuide info={order.bank_transfer} />}
        <div>
          <Link className="shop-button" to={`/my-orders/${order.id}`}>Theo dõi đơn hàng</Link>
          <Link className="shop-button outline" to="/products">Tiếp tục mua sắm</Link>
        </div>
      </div>
    );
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
        <h1>Đặt hàng</h1>
        <Link className="cc-link" to="/cart">Sửa giỏ hàng</Link>
      </header>
      <form className="cc-layout" onSubmit={submit} noValidate>
        <div className="cc-sections">
          <section>
            <h2>Giao đến</h2>
            <DeliveryFields
              form={form}
              errors={errors}
              onChange={(name, value) => {
                setForm((f) => ({ ...f, [name]: value }));
                setErrors(({ [name]: _, ...rest }) => rest);
              }}
              addresses={preview.addresses}
              addressId={addressId}
              onAddress={setAddressId}
              save={saveAddress}
              onSave={setSaveAddress}
            />
          </section>
          <section>
            <h2>Thanh toán</h2>
            <div className="cc-choices">
              {preview.payment_methods.map((method) => (
                <label key={method.id} className="cc-choice">
                  <input
                    type="radio"
                    name="payment"
                    disabled={!method.available}
                    checked={payment === method.id}
                    onChange={() => setPayment(method.id)}
                  />
                  <span>
                    <strong>{PAYMENT_LABELS[method.id][0]}</strong>
                    {method.reason || PAYMENT_LABELS[method.id][1]}
                  </span>
                </label>
              ))}
            </div>
          </section>
          <section>
            <h2><label htmlFor="checkout-note">Ghi chú cho shop</label></h2>
            <textarea
              id="checkout-note"
              className="input"
              rows={3}
              maxLength={500}
              placeholder="Ví dụ: giao sau 18 giờ"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </section>
        </div>
        <aside className="cc-summary" aria-label="Đơn hàng của bạn" aria-busy={busy}>
          <h2>Đơn hàng của bạn</h2>
          <ul className="cc-mini">
            {items.map((line) => (
              <li key={line.id}>
                <span>
                  {line.quantity} × {line.variant.product.name}
                  <small>{line.variant.name}</small>
                  {line.issue_message && <em className="cc-problem">{line.issue_message}</em>}
                </span>
                <span>{money(line.line_total)}</span>
              </li>
            ))}
          </ul>
          <CouponBox coupon={preview.coupon} busy={busy} onApply={(code) => { setProblem(null); void load(code); }} />
          <Totals summary={summary} couponCode={preview.coupon?.valid ? preview.coupon.code : undefined} />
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
              {busy ? "Đang xử lý…" : `Đặt hàng ${money(summary.total)}`}
            </button>
          )}
        </aside>
      </form>
    </div>
  );
}
