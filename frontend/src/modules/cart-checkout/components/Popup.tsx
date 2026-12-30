import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";

/** A modal window. The browser keeps the focus inside and closes it on Escape; a click outside closes it too. */
export function Popup({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
    // The safe answer gets the focus, not the close button that comes first.
    dialog.current?.querySelector<HTMLElement>(".cc-keep")?.focus();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="cc-popup"
      aria-label={title}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div>
        <header>
          <h2>{title}</h2>
          <button type="button" aria-label="Đóng" onClick={onClose}>
            <X size={20} />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
