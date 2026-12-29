import { ProductIllustration } from "../../catalog/components/ProductIllustration";
import type { CartLineData } from "../services/cartApi";
import { Popup } from "./Popup";

const SHOWN = 4;

/** Asks before anything leaves the cart. */
export function RemoveDialog({
  lines,
  onConfirm,
  onClose,
}: {
  lines: CartLineData[];
  onConfirm: () => void;
  onClose: () => void;
}) {
  const one = lines.length === 1;
  return (
    <Popup title={one ? "Xóa sản phẩm này khỏi giỏ?" : `Xóa ${lines.length} sản phẩm khỏi giỏ?`} onClose={onClose}>
      <ul className="cc-popup-lines">
        {lines.slice(0, SHOWN).map((line) => (
          <li key={line.id}>
            <span className="cc-thumb">
              <ProductIllustration product={line.variant.product} />
            </span>
            <span>
              <strong>{line.variant.product.name}</strong>
              <small>{[line.variant.name, `Số lượng ${line.quantity}`].filter(Boolean).join(" • ")}</small>
            </span>
          </li>
        ))}
      </ul>
      {lines.length > SHOWN && <p>và {lines.length - SHOWN} sản phẩm khác.</p>}
      <footer>
        <button type="button" className="cc-keep" onClick={onClose}>
          Giữ lại
        </button>
        <button type="button" className="cc-delete" onClick={onConfirm}>
          {one ? "Xóa sản phẩm" : `Xóa ${lines.length} sản phẩm`}
        </button>
      </footer>
    </Popup>
  );
}
