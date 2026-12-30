import { useState } from "react";
import { money } from "../../../shared/ui/format";
import type { Week } from "../services/reportApi";
import { longDate, shortDate, shortMoney } from "../services/reportLogic";

/** Revenue or completed orders of the last weeks. Pick a week to read both figures. */
export function WeekCompare({ weeks }: { weeks: Week[] }) {
  const [metric, setMetric] = useState<"revenue" | "orders">("revenue");
  const [picked, setPicked] = useState(weeks.length - 1);
  const values = weeks.map((week) => week[metric]);
  const most = Math.max(1, ...values);
  const average = values.reduce((sum, value) => sum + value, 0) / values.length;
  const week = weeks[picked];
  return (
    <section className="rp-card">
      <header>
        <div>
          <h2>Đối chiếu Doanh thu & Số đơn</h2>
          <p>Chọn từng tuần để xem chi tiết doanh thu và số đơn hoàn tất.</p>
        </div>
        <div className="rp-switch is-teal" role="group" aria-label="Số liệu trên biểu đồ tuần">
          <button type="button" aria-pressed={metric === "revenue"} onClick={() => setMetric("revenue")}>
            Doanh thu
          </button>
          <button type="button" aria-pressed={metric === "orders"} onClick={() => setMetric("orders")}>
            Số đơn
          </button>
        </div>
      </header>
      <div className="rp-weeks">
        {weeks.map((item, i) => (
          <button
            key={item.from}
            type="button"
            aria-pressed={i === picked}
            onClick={() => setPicked(i)}
            aria-label={`Tuần từ ${longDate(item.from)}: ${money(item.revenue)}, ${item.orders} đơn`}
          >
            {/* 34px is the label above the bar and its gap. */}
            <span>
              <b>{metric === "revenue" ? shortMoney(item.revenue) : `${item.orders} đơn`}</b>
              <i
                className={values[i] > 0 && values[i] >= average ? "is-high" : undefined}
                style={{ height: `calc((100% - 34px) * ${values[i] / most})` }}
              />
            </span>
            <small>
              T{i + 1} ({shortDate(item.from)})
            </small>
          </button>
        ))}
      </div>
      <p className="rp-picked" aria-live="polite">
        <span>
          Đang xem:{" "}
          <em>
            Tuần {picked + 1} ({shortDate(week.from)} đến {shortDate(week.to)})
          </em>
        </span>
        <span>Doanh thu: {shortMoney(week.revenue)}</span>
        <em>Hoàn tất: {week.orders} đơn</em>
      </p>
    </section>
  );
}
