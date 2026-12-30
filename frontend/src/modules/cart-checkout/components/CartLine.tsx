import { Minus, Plus, Trash2 } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { money } from "../../../shared/ui/format";
import { ProductIllustration } from "../../catalog/components/ProductIllustration";
import { ServiceLine } from "../../badminton-utilities/components/OrderTools";
import type { CartLineData } from "../services/cartApi";
import { canOrder, parseQuantity } from "../services/cartLogic";

type Props = {
  line: CartLineData;
  quantity: number;
  error?: string;
  onQuantity: (quantity: number) => void;
  onRemove: () => void;
  chosen: boolean;
  onChoose: (chosen: boolean) => void;
  /** Extra strip at the bottom of the card. */
  children?: ReactNode;
};

export function CartLine({ line, quantity, error, onQuantity, onRemove, chosen, onChoose, children }: Props) {
  const { product } = line.variant;
  const [text, setText] = useState(String(quantity));
  useEffect(() => setText(String(quantity)), [quantity]);

  const canBuy = canOrder(line);
  const commit = () => {
    const next = parseQuantity(text, line.max_quantity);
    setText(String(next ?? quantity));
    if (next !== null && next !== quantity) onQuantity(next);
  };

  return (
    <li className={!canBuy ? "cc-line is-blocked" : chosen ? "cc-line" : "cc-line is-left-out"}>
      {canBuy && (
        <label className="cc-choose">
          <input
            type="checkbox"
            aria-label={`Chọn ${product.name} ${line.variant.name ?? ""} để đặt hàng`}
            checked={chosen}
            onChange={(e) => onChoose(e.target.checked)}
          />
        </label>
      )}
      <div className="cc-thumb">
        <ProductIllustration product={product} />
      </div>
      <div className="cc-line-info">
        <span className="cc-kind">
          {[product.brand?.name.toUpperCase(), product.category?.name].filter(Boolean).join(" • ")}
        </span>
        {line.issue === "unavailable" ? (
          <strong>{product.name}</strong>
        ) : (
          <Link to={`/products/${product.slug}`}>{product.name}</Link>
        )}
        <span>Phân loại: {[line.variant.name, line.variant.color].filter(Boolean).join(" • ") || line.variant.sku}</span>
        <ServiceLine value={line.stringing} />
        {line.previous_price !== null && (
          <em className="cc-note">
            Giá đã {line.unit_price > line.previous_price ? "tăng" : "giảm"} từ lúc bạn thêm vào giỏ.
          </em>
        )}
        {(error || line.issue_message) && (
          <em className="cc-problem" role="alert">
            {error || line.issue_message}
            {!error && line.issue === "insufficient_stock" && (
              <button type="button" onClick={() => onQuantity(line.max_quantity)}>
                Giảm còn {line.max_quantity}
              </button>
            )}
          </em>
        )}
      </div>
      {canBuy && (
        <div className="cc-stepper" role="group" aria-label={`Số lượng ${product.name}`}>
          <button type="button" aria-label="Giảm một" disabled={quantity <= 1} onClick={() => onQuantity(quantity - 1)}>
            <Minus size={16} />
          </button>
          <input
            inputMode="numeric"
            aria-label="Số lượng"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
          />
          <button
            type="button"
            aria-label="Thêm một"
            disabled={quantity >= line.max_quantity}
            onClick={() => onQuantity(quantity + 1)}
          >
            <Plus size={16} />
          </button>
        </div>
      )}
      {canBuy && (
        <div className="cc-line-total">
          <strong>{money(line.unit_price * quantity)}</strong>
          {(quantity > 1 || line.previous_price !== null) && (
            <span className="cc-unit">
              Đơn giá: {money(line.unit_price)}
              {line.previous_price !== null && <s>{money(line.previous_price)}</s>}
            </span>
          )}
        </div>
      )}
      <button type="button" className="cc-remove" aria-label={`Bỏ ${product.name} khỏi giỏ`} onClick={onRemove}>
        <Trash2 size={18} />
      </button>
      {canBuy && children}
    </li>
  );
}
