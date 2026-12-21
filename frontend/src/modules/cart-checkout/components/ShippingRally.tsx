import { money } from "../../../shared/ui/format";
import type { Summary } from "../services/cartApi";
import { shuttleFlight } from "../services/cartLogic";

/** Free-shipping progress drawn as a rally: the shuttle clears the net when the order qualifies. */
export function ShippingRally({ summary }: { summary: Summary }) {
  const flight = shuttleFlight(summary.subtotal, summary.free_shipping_from);
  const done = flight.progress === 1;
  return (
    <div className={done ? "cc-rally is-done" : "cc-rally"}>
      <p>
        {done ? (
          "Đơn này được miễn phí vận chuyển."
        ) : (
          <>
            Mua thêm <strong>{money(summary.free_shipping_remaining)}</strong> để được miễn phí vận chuyển.
          </>
        )}
      </p>
      <svg
        viewBox="0 0 320 64"
        role="progressbar"
        aria-label="Tiến độ miễn phí vận chuyển"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(flight.progress * 100)}
      >
        <path className="cc-court" d="M4 58H316" />
        <path className="cc-net" d="M236 58V30M236 32H250M236 38H250M236 44H250M243 30V48M250 30V48" />
        <path className="cc-flight" d={flight.path} />
        <g transform={`translate(${flight.x} ${flight.y}) rotate(${flight.angle})`}>
          <path className="cc-feather" d="M-13 -7L1 -3V3L-13 7L-10 0Z" />
          <circle className="cc-cork" cx="3" r="4" />
        </g>
      </svg>
    </div>
  );
}
