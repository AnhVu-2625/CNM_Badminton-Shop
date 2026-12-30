import { Check, CircleCheck, ClipboardCheck, House, ReceiptText, Truck } from "lucide-react";
import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { money } from "../../../shared/ui/format";
import { ProductIllustration } from "../../catalog/components/ProductIllustration";
import { addressText, dateTime } from "../../orders/services/orderLogic";
import type { CartLineData, PlacedOrder } from "../services/cartApi";
import { ServiceLine } from "../../badminton-utilities/components/OrderTools";
import { paymentWording } from "../services/cartLogic";
import { BankTransferGuide } from "./BankTransferGuide";
import { Steps } from "./Steps";
import { Totals } from "./Totals";

type Props = {
  order: PlacedOrder;
  /** The account holder, who may differ from the receiver. */
  buyer: string;
  /** The cart as it was ordered; only used for the pictures. */
  lines: CartLineData[];
};

export function OrderDone({ order, buyer, lines }: Props) {
  const wording = paymentWording(order.payment_method);
  const progress = [
    { icon: Check, label: "Đã tiếp nhận", text: dateTime(order.placed_at) },
    { icon: ClipboardCheck, label: "Shop xác nhận", text: wording.next },
    { icon: Truck, label: "Giao hàng", text: "Sau khi xác nhận" },
    { icon: House, label: "Hoàn thành", text: "Khi bạn nhận hàng" },
  ];
  return (
    <div className="cc-page">
      <header className="cc-head">
        <div>
          <span className="cc-eyebrow">Xác nhận đơn hàng</span>
          <h1>Đơn hàng đã được ghi nhận</h1>
        </div>
        <Steps current={3} />
      </header>
      <section className="cc-thanks">
        <span className="cc-thanks-mark">
          <CircleCheck size={34} />
        </span>
        <div>
          <h2>Cảm ơn {buyer}! Sẵn sàng ra sân cùng bộ đồ mới.</h2>
          <p>{wording.message(money(Number(order.total)))}</p>
        </div>
        <OrderCode code={order.code} />
      </section>
      <div className="cc-layout cc-done">
        <div className="cc-sections">
          {order.bank_transfer && <BankTransferGuide info={order.bank_transfer} />}
          {order.payment_method === "stripe" && <Link className="shop-button" to={`/payment/result?order_id=${order.id}`}>Tiếp tục thanh toán qua Stripe</Link>}
          <section>
            <div className="cc-section-head">
              <h2>Tiến trình xử lý tiếp theo</h2>
              <span className="cc-tag">Bước 1 / 4</span>
            </div>
            <ol className="cc-progress">
              {progress.map(({ icon: Icon, label, text }, i) => (
                <li key={label} className={["is-done", "is-next"][i]}>
                  <b>
                    <Icon size={15} strokeWidth={2.4} />
                  </b>
                  <strong>{label}</strong>
                  <small>{text}</small>
                </li>
              ))}
            </ol>
          </section>
          <section>
            <h2>Sản phẩm đã đặt ({order.items.reduce((sum, item) => sum + item.quantity, 0)})</h2>
            <ul className="cc-ordered">
              {order.items.map((item) => {
                const product = lines.find((line) => line.variant_id === item.variant_id)?.variant.product;
                return (
                  <li key={item.id}>
                    <div className="cc-thumb">{product && <ProductIllustration product={product} />}</div>
                    <span>
                      <strong>
                        {item.product_name} × {item.quantity}
                      </strong>
                      <small>{item.variant_name}</small>
                      <ServiceLine value={item.stringing} />
                    </span>
                    <b>{money(Number(item.line_total))}</b>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
        <aside className="cc-summary cc-receipt" aria-label="Biên nhận đơn hàng">
          <header>
            <div>
              <h2>Biên nhận đơn hàng</h2>
              <span>{wording.status}</span>
            </div>
            <ReceiptText size={20} />
          </header>
          <div className="cc-ship-to">
            <small>Địa chỉ nhận hàng</small>
            <strong>
              {order.customer_name} • {order.customer_phone}
            </strong>
            <span>{addressText(order.shipping_address)}</span>
          </div>
          <Totals
            summary={{
              subtotal: Number(order.subtotal),
              discount: Number(order.discount_amount),
              shipping_fee: Number(order.shipping_fee),
              total: Number(order.total),
            }}
            couponCode={order.coupon_code ?? undefined}
            label={wording.total}
          />
          <div className="cc-done-actions">
            <Link className="shop-button cc-go" to={`/my-orders/${order.id}`}>
              <Truck size={18} /> Theo dõi đơn hàng
            </Link>
            <Link className="shop-button outline cc-go" to="/products">
              Tiếp tục mua sắm
            </Link>
          </div>
          <p className="cc-hint cc-after">Cần đổi hoặc hủy? Mở trang theo dõi đơn hàng.</p>
        </aside>
      </div>
    </div>
  );
}

function OrderCode({ code }: { code: string }) {
  const [label, setLabel] = useState("Sao chép");
  const text = useRef<HTMLElement>(null);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setLabel("Đã chép");
    } catch {
      // Blocked, or not on https: select the code so the customer can copy it by hand.
      if (text.current) window.getSelection()?.selectAllChildren(text.current);
      setLabel("Đã chọn mã");
    }
    setTimeout(() => setLabel("Sao chép"), 2500);
  };
  return (
    <div className="cc-order-code">
      <small>Mã đơn hàng của bạn</small>
      <div>
        <strong ref={text}>{code}</strong>
        <button type="button" onClick={copy} aria-live="polite">
          {label}
        </button>
      </div>
    </div>
  );
}
