import type { ReactNode } from "react";
import { Link } from "react-router-dom";

/** Full-page message for the states that have nothing else to show. */
export function Notice({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: { label: string; to?: string; onClick?: () => void };
}) {
  return (
    <div className="cc-page cc-notice">
      <h1>{title}</h1>
      <p>{children}</p>
      {action?.to && (
        <Link className="shop-button" to={action.to}>
          {action.label}
        </Link>
      )}
      {action?.onClick && (
        <button type="button" className="shop-button" onClick={action.onClick}>
          {action.label}
        </button>
      )}
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="cc-page" role="status" aria-label="Đang tải">
      <div className="cc-layout">
        <div className="shop-skeleton" />
        <div className="shop-skeleton" />
      </div>
    </div>
  );
}
