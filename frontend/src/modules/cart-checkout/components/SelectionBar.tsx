import { useEffect, useRef } from "react";

type Props = {
  chosen: number;
  /** Lines that can be ordered. */
  total: number;
  /** Lines that are sold out or no longer sold. */
  unavailable: number;
  busy: boolean;
  onAll: (chosen: boolean) => void;
  onRemoveChosen: () => void;
  onRemoveUnavailable: () => void;
};

/** "Select all" and the delete buttons above the cart lines. */
export function SelectionBar({ chosen, total, unavailable, busy, onAll, onRemoveChosen, onRemoveUnavailable }: Props) {
  const box = useRef<HTMLInputElement>(null);
  useEffect(() => {
    box.current!.indeterminate = chosen > 0 && chosen < total;
  }, [chosen, total]);
  return (
    <div className="cc-select-bar">
      <label>
        <input
          ref={box}
          type="checkbox"
          disabled={!total}
          checked={total > 0 && chosen === total}
          onChange={(e) => onAll(e.target.checked)}
        />
        Chọn tất cả ({chosen}/{total})
      </label>
      {unavailable > 0 && (
        <button type="button" disabled={busy} onClick={onRemoveUnavailable}>
          Xóa {unavailable} món hết hàng
        </button>
      )}
      <button type="button" disabled={busy || !chosen} onClick={onRemoveChosen}>
        Xóa đã chọn
      </button>
    </div>
  );
}
