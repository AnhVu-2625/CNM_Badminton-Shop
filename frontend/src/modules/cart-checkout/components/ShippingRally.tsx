import { money } from "../../../shared/ui/format";
import type { Summary } from "../services/cartApi";
import { shuttleFlight } from "../services/cartLogic";

/** Free-shipping progress drawn as a rally: the shuttle clears the net when the order qualifies. */
export function ShippingRally({ summary }: { summary: Summary }) {
  const flight = shuttleFlight(summary.subtotal, summary.free_shipping_from);
  const done = flight.progress === 1;
  return (
    <div className="cc-rally">
      <p>
        <strong>{done ? "Đạt mốc miễn phí ship" : `Mua thêm ${money(summary.free_shipping_remaining)}`}</strong>
        <b>{done ? "Miễn phí" : "để miễn phí ship"}</b>
      </p>
      <svg
        viewBox="0 0 320 118"
        role="progressbar"
        aria-label="Tiến độ miễn phí vận chuyển"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(flight.progress * 100)}
      >
        <rect className="cc-court" width="320" height="118" rx="6" />
        <path className="cc-lines-out" d="M10 10H310V108H10Z" />
        <path
          className="cc-lines-in"
          d="M10 20H310M10 98H310M28 10V108M292 10V108M114 10V108M206 10V108M10 59H114M206 59H310"
        />
        <path className="cc-flight is-rest" d={flight.route} />
        <path className="cc-net" d="M160 6V112" />
        <g className="cc-post">
          <circle cx="160" cy="6" r="2.5" />
          <circle cx="160" cy="112" r="2.5" />
        </g>
        <path className="cc-flight" d={flight.path} />
        <circle className="cc-start" cx="44" cy="82" r="6.5" />
        <circle className="cc-target" cx="276" cy="58" r="7" />
        <g transform={`translate(${flight.x} ${flight.y}) rotate(${flight.angle})`}>
          <path className="cc-feather" d="M-19 -9L-2 -3V3L-19 9L-14 0Z" />
          <circle className="cc-cork" r="4.5" />
        </g>
      </svg>
      <div className="cc-rally-ends">
        <span>{money(0)}</span>
        <span>{money(summary.free_shipping_from / 2)}</span>
        <b>{money(summary.free_shipping_from)} (Freeship)</b>
      </div>
    </div>
  );
}
