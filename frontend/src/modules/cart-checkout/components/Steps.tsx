import { Check, ChevronRight } from "lucide-react";
import { Fragment } from "react";

const STEPS = ["Giỏ hàng", "Đặt hàng", "Hoàn tất"];

/** Where the customer is between the cart (1) and the placed order (3). */
export function Steps({ current }: { current: 1 | 2 | 3 }) {
  return (
    <ol className="cc-steps" aria-label="Các bước đặt hàng">
      {STEPS.map((label, i) => {
        const done = i + 1 < current;
        return (
          <Fragment key={label}>
            {i > 0 && (
              <li aria-hidden="true">
                <ChevronRight size={15} />
              </li>
            )}
            <li
              className={i + 1 === current ? "is-now" : done ? "is-done" : ""}
              aria-current={i + 1 === current ? "step" : undefined}
            >
              <b>{done ? <Check size={14} strokeWidth={3} /> : i + 1}</b>
              {label}
            </li>
          </Fragment>
        );
      })}
    </ol>
  );
}
