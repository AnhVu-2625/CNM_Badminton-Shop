import { Check } from "lucide-react";
import { Link } from "react-router-dom";
import { money } from "../../../shared/ui/format";
import { ProductIllustration } from "../../catalog/components/ProductIllustration";
import type { OrderBase, OrderLine, TimelineEntry } from "../services/orderApi";
import { dateTime, EVENT_LABELS, statusLabel, TRACK_LABELS, trackStep } from "../services/orderLogic";

export function StatusTag({ order }: { order: OrderBase }) {
  return <span className={`od-tag is-${order.awaiting_payment ? "unpaid" : order.status}`}>{statusLabel(order)}</span>;
}

/** History entries that date each step of the track. */
const TRACK_EVENTS = ["placed", "confirmed", "shipping", "completed"];

export function StatusTrack({ status, timeline = [] }: { status: string; timeline?: TimelineEntry[] }) {
  const current = trackStep(status);
  if (current < 0) return null;
  return (
    <ol className="od-track">
      {TRACK_LABELS.map((label, step) => (
        <li
          key={label}
          className={step < current || current === 3 ? "is-done" : step === current ? "is-now" : ""}
          aria-current={step === current ? "step" : undefined}
        >
          <span>{(step < current || current === 3) && <Check size={14} strokeWidth={3} />}</span>
          {label}
          {step <= current && <StepTime entry={timeline.find((entry) => entry.action === TRACK_EVENTS[step])} />}
        </li>
      ))}
    </ol>
  );
}
const StepTime = ({ entry }: { entry?: TimelineEntry }) => (entry ? <small>{dateTime(entry.at)}</small> : null);

function LineThumb({ line }: { line: OrderLine }) {
  return <div className="od-thumb">{line.product && <ProductIllustration product={line.product} />}</div>;
}

export function OrderLines({ lines, linked = false }: { lines: OrderLine[]; linked?: boolean }) {
  return (
    <ul className="od-lines">
      {lines.map((line) => (
        <li key={line.id}>
          <LineThumb line={line} />
          <div>
            {linked && line.product?.status === "active" ? (
              <Link to={`/products/${line.product.slug}`}>{line.product_name}</Link>
            ) : (
              <strong>{line.product_name}</strong>
            )}
            <small>{[line.variant_name, !linked && line.sku].filter(Boolean).join(", ")}</small>
            <small>{line.stringing && `${line.stringing.name} ? ${line.stringing.kg} kg ? `}{money(Number(line.unit_price))} × {line.quantity}</small>
          </div>
          <strong className="od-num">{money(Number(line.line_total))}</strong>
        </li>
      ))}
    </ul>
  );
}

export function OrderTotals({ order }: { order: OrderBase }) {
  const discount = Number(order.discount_amount);
  return (
    <dl className="od-totals">
      <div>
        <dt>Tạm tính</dt>
        <dd>{money(Number(order.subtotal))}</dd>
      </div>
      {discount > 0 && (
        <div>
          <dt>Giảm giá {order.coupon_code}</dt>
          <dd>−{money(discount)}</dd>
        </div>
      )}
      <div>
        <dt>Vận chuyển</dt>
        <dd>{Number(order.shipping_fee) ? money(Number(order.shipping_fee)) : "Miễn phí"}</dd>
      </div>
      <div className="od-grand">
        <dt>Tổng cộng</dt>
        <dd>{money(Number(order.total))}</dd>
      </div>
    </dl>
  );
}

export function Timeline({ order }: { order: OrderBase }) {
  return (
    <ol className="od-timeline">
      {[...(order.timeline || [])].reverse().map((entry, i) => (
        <li key={i}>
          <strong>
            {/* Only staff receive the actor; without it the reader is the customer. */}
            {entry.action === "cancel_requested" && !("actor" in entry)
              ? "Bạn yêu cầu hủy đơn"
              : (EVENT_LABELS[entry.action] ?? entry.action)}
          </strong>
          <small>
            {dateTime(entry.at)}
            {entry.actor && `, ${entry.actor}`}
          </small>
          {entry.note && <p>{entry.note}</p>}
        </li>
      ))}
    </ol>
  );
}

export function Pager({ page, last, onPage }: { page: number; last: number; onPage: (page: number) => void }) {
  if (last <= 1) return null;
  return (
    <nav className="od-pager" aria-label="Phân trang">
      <button type="button" className="btn-outline" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        Trang trước
      </button>
      <span>
        Trang {page} / {last}
      </span>
      <button type="button" className="btn-outline" disabled={page >= last} onClick={() => onPage(page + 1)}>
        Trang sau
      </button>
    </nav>
  );
}

export function Tabs({
  tabs,
  value,
  onChange,
}: {
  tabs: { id: string; label: string; count?: number; urgent?: boolean }[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <div className="od-tabs" role="group" aria-label="Lọc đơn hàng">
      {tabs.map((tab) => (
        <button key={tab.id} type="button" aria-pressed={value === tab.id} onClick={() => onChange(tab.id)}>
          {tab.label}
          {!!tab.count && <b className={tab.urgent ? "is-urgent" : ""}>{tab.count}</b>}
        </button>
      ))}
    </div>
  );
}
