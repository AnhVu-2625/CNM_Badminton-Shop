import { X } from "lucide-react";
import type { ReactNode } from "react";
import { useEffect, useRef } from "react";
import "../styles/management.css";
import { statusLabels } from "../demo/index";
export const money = (n: number) => n.toLocaleString("vi-VN") + "₫";
export const nextId = (items: { id: number }[]) =>
  Math.max(0, ...items.map((i) => i.id)) + 1;
export function Badge({
  status,
  request = false,
}: {
  status: string;
  request?: boolean;
}) {
  return (
    <span className={"mg-badge status-" + status}>
      {request && status === "pending"
        ? "Chờ duyệt"
        : statusLabels[status] || status}
    </span>
  );
}
export function Modal({
  title,
  children,
  close,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement;
    ref.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "Tab") {
        const nodes = ref.current?.querySelectorAll<HTMLElement>(
          "button,input,select,textarea,a[href]",
        );
        if (!nodes?.length) return;
        const first = nodes[0],
          last = nodes[nodes.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("keydown", key);
      previous?.focus();
    };
  }, []);
  return (
    <div
      className="mg-modal-backdrop"
      onClick={(e) => e.target === e.currentTarget && close()}
    >
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="mg-modal"
      >
        <header>
          <h2>{title}</h2>
          <button
            className="mg-icon"
            aria-label="Đóng hộp thoại"
            onClick={close}
          >
            <X size={20} />
          </button>
        </header>
        {children}
      </div>
    </div>
  );
}
export function SparkleMark() {
  return <span className="mg-sparkle">✳</span>;
}
