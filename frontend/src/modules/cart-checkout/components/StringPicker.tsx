import { ShoppingCart, SlidersHorizontal } from "lucide-react";
import { useId, useState } from "react";
import { money } from "../../../shared/ui/format";
import type { Product } from "../../../types/index";
import { toProblem } from "../services/cartApi";

/** Strings sold by the shop, offered under a racket. They are ordinary products and become their own cart line. */
export function StringPicker({ strings, inCart, onAdd }: {
  strings: Product[];
  /** Quantity already in the cart, by variant id. */
  inCart: Map<number, number>;
  onAdd: (variantId: number) => Promise<void>;
}) {
  const id = useId();
  const [chosen, setChosen] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  // The list changes with stock, so an old choice may be gone.
  const product = strings.find((p) => p.id === chosen) ?? strings[0];
  if (!product) return null;
  const variantId = product.variants[0].id;
  const count = inCart.get(variantId);

  const add = async () => {
    setBusy(true);
    setProblem("");
    try {
      await onAdd(variantId);
    } catch (e) {
      setProblem(toProblem(e).message);
    }
    setBusy(false);
  };

  return (
    <div className="cc-strings">
      <header>
        <strong><SlidersHorizontal size={16} /> Chọn cước cho vợt này</strong>
        <span>Cước giao rời, chưa gồm đan</span>
      </header>
      <div>
        <label htmlFor={id}>Loại cước</label>
        <select id={id} value={product.id} onChange={(e) => { setChosen(Number(e.target.value)); setProblem(""); }}>
          {strings.map((p) => (
            <option key={p.id} value={p.id}>{p.name} (+{money(Number(p.base_price))})</option>
          ))}
        </select>
        <button type="button" className="cc-add" disabled={busy} onClick={add}>
          <ShoppingCart size={16} /> {busy ? "Đang thêm…" : "Thêm cước"}
        </button>
      </div>
      {count ? <small role="status">Trong giỏ đang có {count} {product.name}.</small> : null}
      {problem && <em className="cc-problem" role="alert">{problem}</em>}
    </div>
  );
}
