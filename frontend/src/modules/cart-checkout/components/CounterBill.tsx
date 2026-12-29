import { Minus, Plus } from "lucide-react";
import { money } from "../../../shared/ui/format";
import {
  cashSuggestions,
  COUNTER_METHODS,
  lineLimit,
  parseMoney,
  type BillLine,
  type CounterMethod,
  type CounterProduct,
} from "../services/counterLogic";

/** Products on the bill, with buttons to change how many. */
export function BillLines({
  bill,
  onStep,
}: {
  bill: BillLine[];
  onStep: (product: CounterProduct, by: number) => void;
}) {
  if (!bill.length) return <p className="cs-empty">Chọn sản phẩm bên trái để thêm vào đơn.</p>;
  return (
    <ul>
      {bill.map(({ product, quantity }) => (
        <li key={product.variant_id}>
          <div>
            <strong>{product.name}</strong>
            <small>{[product.variant, money(product.price)].filter(Boolean).join(" • ")}</small>
          </div>
          <div className="cs-stepper">
            <button
              type="button"
              aria-label={`${quantity === 1 ? "Bỏ" : "Bớt"} ${product.name}`}
              onClick={() => onStep(product, -1)}
            >
              <Minus size={16} />
            </button>
            <span aria-live="polite">{quantity}</span>
            <button
              type="button"
              aria-label={`Thêm ${product.name}`}
              disabled={quantity >= lineLimit(product)}
              onClick={() => onStep(product, 1)}
            >
              <Plus size={16} />
            </button>
          </div>
          <b>{money(product.price * quantity)}</b>
        </li>
      ))}
    </ul>
  );
}

type PaymentProps = {
  total: number;
  method: CounterMethod;
  onMethod: (method: CounterMethod) => void;
  /** What the customer handed over, as typed. */
  cash: string;
  onCash: (text: string) => void;
  /** Whether the seller saw the transfer arrive. */
  received: boolean;
  onReceived: (received: boolean) => void;
};

export function CounterPayment({ total, method, onMethod, cash, onCash, received, onReceived }: PaymentProps) {
  const given = parseMoney(cash);
  return (
    <>
      <div className="cs-methods" role="group" aria-label="Cách thanh toán">
        {COUNTER_METHODS.map(([id, label]) => (
          <button key={id} type="button" aria-pressed={method === id} onClick={() => onMethod(id)}>
            {label}
          </button>
        ))}
      </div>
      {method === "pos_cash" ? (
        <div className="cs-cash">
          <label>
            Khách đưa
            <input
              inputMode="numeric"
              placeholder={money(total)}
              value={cash && given.toLocaleString("vi-VN")}
              onChange={(e) => onCash(e.target.value.slice(0, 15))}
            />
          </label>
          <p>
            {cashSuggestions(total).map((amount) => (
              <button key={amount} type="button" onClick={() => onCash(String(amount))}>
                {money(amount)}
              </button>
            ))}
          </p>
          {given > total && (
            <p className="cs-row">
              <span>Trả lại khách</span>
              <strong>{money(given - total)}</strong>
            </p>
          )}
        </div>
      ) : (
        <label className="cs-check">
          <input type="checkbox" checked={received} onChange={(e) => onReceived(e.target.checked)} /> Tiền đã vào tài
          khoản của shop
        </label>
      )}
    </>
  );
}
