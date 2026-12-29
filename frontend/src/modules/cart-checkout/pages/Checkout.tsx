import { ArrowLeft, MapPin } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import "../cart-checkout.css";
import { PaymentChoices, ShippingChoices } from "../components/CheckoutChoices";
import { CheckoutSummary } from "../components/CheckoutSummary";
import { DeliveryFields } from "../components/DeliveryFields";
import { Notice, PageSkeleton } from "../components/Notice";
import { OrderDone } from "../components/OrderDone";
import { Steps } from "../components/Steps";
import {
  fetchCheckout,
  newIdempotencyKey,
  placeOrder,
  toProblem,
  type ApiProblem,
  type CheckoutPreview,
  type PlacedOrder,
  type SavedAddress,
} from "../services/cartApi";
import {
  addressToForm,
  checkoutPath,
  chosenVariants,
  COURT,
  savedAddress,
  serverFieldErrors,
  validateDelivery,
  type DeliveryForm,
  type FieldErrors,
} from "../services/cartLogic";
import { forgetSelection } from "../services/useSelection";

export function Checkout() {
  const [params] = useSearchParams();
  // The code the customer already applied in the cart.
  const cartCoupon = useRef(params.get("coupon") || undefined);
  // The lines chosen in the cart; the whole cart when the address names none.
  const [chosen] = useState(() => chosenVariants(params.get("items")));
  const [preview, setPreview] = useState<CheckoutPreview | null>(null);
  const [form, setForm] = useState<DeliveryForm>({
    customer_name: "",
    customer_phone: "",
    customer_email: "",
    line1: "",
    ward: "",
    city: "",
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
      const next = await fetchCheckout(couponCode, chosen);
      setPreview(next);
      return next;
    } catch (e) {
      setProblem(toProblem(e));
    } finally {
      setBusy(false);
    }
  }, [chosen]);

  /** Fills the form from the address book, or clears the address for a new one. */
  const pickAddress = useCallback((address: SavedAddress | null) => {
    const { court: atCourt, ...fields } = address
      ? addressToForm(address)
      : { court: false, line1: "", ward: "", city: "" };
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

  const applyCoupon = (code: string) => {
    setProblem(null);
    void load(code);
  };
  const changeField = (name: keyof DeliveryForm, value: string) => {
    setForm((f) => ({ ...f, [name]: value }));
    setErrors(({ [name]: _, ...rest }) => rest);
  };

  /** Names the saved address, or carries the typed one. */
  const receiver = () => {
    if (saved) return { address_id: saved.id };
    return {
      customer_name: form.customer_name.trim(),
      customer_phone: form.customer_phone,
      shipping_address: {
        line1: form.line1.trim(),
        line2: court ? COURT : null,
        ward: form.ward.trim(),
        city: form.city.trim(),
      },
      save_address: saveAddress,
    };
  };
  const orderPayload = (couponCode?: string) => ({
    ...receiver(),
    customer_email: form.customer_email.trim() || null,
    note: note.trim() || null,
    payment_method: payment,
    coupon_code: couponCode,
    variant_ids: chosen,
    expected_total: preview!.cart.summary.total,
  });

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
      const placed = await placeOrder(orderPayload(couponCode), orderKey.current);
      forgetSelection();
      setOrder(placed);
      window.scrollTo(0, 0);
    } catch (e) {
      const failure = toProblem(e);
      setErrors(serverFieldErrors(failure.errors));
      // The cart, price or coupon moved: fetch the new numbers so the customer can review them.
      const isOutdated = failure.status === 409 || failure.code === "COUPON_INVALID" || failure.code === "CART_EMPTY";
      if (isOutdated) await load(couponCode);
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
        action={
          problem.status === 401
            ? { label: "Đăng nhập", to: `/login?next=${encodeURIComponent(checkoutPath(chosen))}` }
            : { label: "Tải lại", onClick: start }
        }
      >
        {problem.message}
      </Notice>
    ) : (
      <PageSkeleton />
    );

  if (!preview.cart.items.length)
    return (
      <Notice title="Chưa có gì để đặt" action={{ label: "Về giỏ hàng", to: "/cart" }}>
        Sản phẩm bạn chọn không còn trong giỏ. Chọn lại trong giỏ hàng rồi quay lại đây.
      </Notice>
    );

  return (
    <div className="cc-page">
      <header className="cc-head">
        <div className="cc-head-back">
          <Link to="/cart" aria-label="Quay lại giỏ hàng">
            <ArrowLeft size={19} />
          </Link>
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
              <h2>
                <MapPin size={20} /> Địa chỉ nhận hàng
              </h2>
              <div className="cc-places" role="group" aria-label="Nơi nhận hàng">
                <button type="button" aria-pressed={!court} onClick={() => setCourt(false)}>
                  Nhà riêng
                </button>
                <button type="button" aria-pressed={court} onClick={() => setCourt(true)}>
                  {COURT}
                </button>
              </div>
            </div>
            <DeliveryFields
              form={form}
              errors={errors}
              onChange={changeField}
              addresses={preview.addresses}
              savedId={saved?.id ?? null}
              onPick={pickAddress}
              save={saveAddress}
              onSave={setSaveAddress}
            />
            <div className="cc-field cc-order-note">
              <label className="label" htmlFor="checkout-note">
                Ghi chú cho shop & shipper
              </label>
              <input
                id="checkout-note"
                className="input"
                maxLength={500}
                placeholder="Ví dụ: giao giờ hành chính"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
              {note && <small>{note.length}/500 ký tự</small>}
            </div>
          </section>
          <ShippingChoices fee={preview.cart.summary.shipping_fee} />
          <PaymentChoices methods={preview.payment_methods} chosen={payment} onChoose={setPayment} />
        </div>
        <CheckoutSummary preview={preview} problem={problem} busy={busy} onCoupon={applyCoupon} />
      </form>
    </div>
  );
}
