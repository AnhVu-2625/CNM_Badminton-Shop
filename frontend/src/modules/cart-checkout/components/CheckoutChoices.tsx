import { Banknote, CreditCard, Landmark, Truck, WalletCards } from "lucide-react";
import { money } from "../../../shared/ui/format";
import type { CheckoutPreview } from "../services/cartApi";

const PAYMENT_ORDER = ["bank_transfer", "cod", "stripe"] as const;
const PAYMENTS = {
  bank_transfer: {
    icon: Landmark,
    title: "Chuyển khoản ngân hàng",
    text: "Nhận số tài khoản sau khi đặt. Shop xử lý đơn khi đã nhận tiền.",
  },
  cod: { icon: Banknote, title: "Thanh toán khi nhận hàng (COD)", text: "Trả tiền mặt cho người giao hàng." },
  stripe: { icon: CreditCard, title: "Thẻ quốc tế", text: "Thẻ Visa, Mastercard qua trang thanh toán của Stripe." },
};
/** Shown so customers know they are not offered; the API has a single shipping method. */
const OTHER_SHIPPING = [
  { title: "Hỏa tốc 2 giờ", text: "Nhận hàng ngay trong ngày" },
  { title: "Nhận tại shop", text: "Đến cửa hàng lấy hàng" },
];

export function ShippingChoices({ fee }: { fee: number }) {
  return (
    <section>
      <h2>
        <Truck size={20} /> Hình thức vận chuyển
      </h2>
      <div className="cc-ships">
        <label className="cc-ship">
          <input type="radio" name="shipping" checked readOnly />
          <strong>Giao tiêu chuẩn</strong>
          <span>Giao tận nơi theo địa chỉ ở trên</span>
          <b>{fee ? money(fee) : "Miễn phí"}</b>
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
  );
}

type PaymentProps = { methods: CheckoutPreview["payment_methods"]; chosen: string; onChoose: (method: string) => void };

export function PaymentChoices({ methods, chosen, onChoose }: PaymentProps) {
  const sorted = PAYMENT_ORDER.flatMap((id) => methods.find((method) => method.id === id) ?? []);
  return (
    <section>
      <h2>
        <WalletCards size={20} /> Phương thức thanh toán
      </h2>
      <div className="cc-choices">
        {sorted.map((method) => {
          const { icon: Icon, title, text } = PAYMENTS[method.id];
          return (
            <label key={method.id} className="cc-choice">
              <Icon size={24} />
              <input
                type="radio"
                name="payment"
                disabled={!method.available}
                checked={chosen === method.id}
                onChange={() => onChoose(method.id)}
              />
              <span>
                <strong>{title}</strong>
                {method.reason || text}
              </span>
            </label>
          );
        })}
      </div>
    </section>
  );
}
