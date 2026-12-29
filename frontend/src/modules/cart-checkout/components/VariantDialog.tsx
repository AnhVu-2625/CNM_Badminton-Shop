import { useState } from "react";
import { money } from "../../../shared/ui/format";
import type { Product } from "../../../types/index";
import { bySize, stockLeft } from "../../catalog/services/stock";
import { toProblem } from "../services/cartApi";
import { Popup } from "./Popup";

/** Picks a size or version of a suggested product without leaving the cart. Nothing is chosen in advance. */
export function VariantDialog({
  product,
  onAdd,
  onClose,
}: {
  product: Product;
  onAdd: (variantId: number) => Promise<void>;
  onClose: () => void;
}) {
  const [chosen, setChosen] = useState<number | null>(null);
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const variants = [...product.variants].sort(bySize);

  const add = async () => {
    if (chosen === null) return setProblem("Chọn một phân loại trước khi thêm vào giỏ.");
    setBusy(true);
    setProblem("");
    try {
      await onAdd(chosen);
      onClose();
    } catch (e) {
      setProblem(toProblem(e).message);
      setBusy(false);
    }
  };

  return (
    <Popup title={product.name} onClose={onClose}>
      <fieldset className="cc-variants">
        <legend>Chọn phân loại</legend>
        {variants.map((variant) => {
          const left = stockLeft(variant);
          return (
            <label key={variant.id} className={left ? undefined : "is-out"}>
              <input
                type="radio"
                name="variant"
                disabled={!left}
                checked={chosen === variant.id}
                onChange={() => {
                  setChosen(variant.id);
                  setProblem("");
                }}
              />
              <strong>{variant.name || variant.sku}</strong>
              <span>{money(Number(variant.price))}</span>
              <small>{left ? `Còn ${left}` : "Hết hàng"}</small>
            </label>
          );
        })}
      </fieldset>
      {problem && (
        <p className="cc-alert" role="alert">
          {problem}
        </p>
      )}
      <footer>
        <button type="button" className="cc-keep" onClick={onClose}>
          Đóng
        </button>
        <button type="button" className="cc-confirm" disabled={busy} onClick={add}>
          {busy ? "Đang thêm…" : "Thêm vào giỏ"}
        </button>
      </footer>
    </Popup>
  );
}
