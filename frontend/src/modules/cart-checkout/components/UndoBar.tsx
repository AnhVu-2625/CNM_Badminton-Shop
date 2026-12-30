import type { CartLineData } from "../services/cartApi";

/** Shown after lines were removed. Lines that cannot be bought any more cannot be brought back. */
export function UndoBar({ removed, busy, onUndo }: { removed: CartLineData[]; busy: boolean; onUndo: () => void }) {
  if (!removed.length) return null;
  return (
    <div className="cc-undo" role="status">
      <span>
        Đã bỏ {removed.length === 1 ? removed[0].variant.product.name : `${removed.length} sản phẩm`} khỏi giỏ.
      </span>
      {removed.some((line) => !line.issue) && (
        <button type="button" disabled={busy} onClick={onUndo}>
          Hoàn tác
        </button>
      )}
    </div>
  );
}
