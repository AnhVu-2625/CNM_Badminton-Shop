import { useState } from "react";
import { money } from "../../../shared/ui/format";
import type { Point } from "../services/reportApi";
import { axisTop, countTop, labelStep, longDate, shortDate, shortMoney } from "../services/reportLogic";

/** Revenue (or completed orders) per day or month. Hover or tap a column for the exact amount; the table below holds every value. */
export function SalesChart({ series, metric = "revenue" }: { series: Point[]; metric?: "revenue" | "orders" }) {
  const [active, setActive] = useState<number | null>(null);
  const best = series.reduce((top, point) => (point[metric] > top[metric] ? point : top), series[0]);
  const byRevenue = metric === "revenue";
  const top = byRevenue ? axisTop(best?.revenue ?? 0) : countTop(best?.orders ?? 0);
  if (!top) return <p className="rp-empty">Không có doanh thu trong khoảng thời gian này.</p>;
  const step = labelStep(series.length, 8);
  const shown = active === null ? null : series[active];

  return (
    <div className="rp-chart">
      <div
        className="rp-plot"
        role="img"
        aria-label={`Biểu đồ ${byRevenue ? "doanh thu" : "số đơn hoàn thành"}. Cao nhất ${byRevenue ? money(best.revenue) : `${best.orders} đơn`} vào ${longDate(best.date)}.`}
        onMouseLeave={() => setActive(null)}
      >
        {[1, 0.5, 0].map((part) => (
          <div key={part} className="rp-grid" style={{ bottom: `${part * 100}%` }}>
            <span>{byRevenue ? shortMoney(top * part) : top * part}</span>
          </div>
        ))}
        <div className="rp-bars">
          {series.map((point, i) => (
            <div
              key={point.date}
              className={`rp-col${active === i ? " is-active" : ""}`}
              onMouseEnter={() => setActive(i)}
              onClick={() => setActive(i)}
            >
              {point[metric] > 0 && (
                <i
                  className={point === best ? "is-best" : undefined}
                  style={{ height: `${(point[metric] / top) * 100}%` }}
                />
              )}
              {i % step === 0 && (
                <small className={(i / step) % 2 ? "rp-spare" : undefined}>{shortDate(point.date)}</small>
              )}
            </div>
          ))}
        </div>
        {shown && active !== null && (
          <div
            className="rp-tip"
            style={{ left: `clamp(76px, ${((active + 0.5) / series.length) * 100}%, calc(100% - 76px))` }}
          >
            <strong>{money(shown.revenue)}</strong>
            {longDate(shown.date)}, {shown.orders} đơn
          </div>
        )}
      </div>
      <details>
        <summary>Xem dạng bảng</summary>
        <div className="rp-table" tabIndex={0} role="region" aria-label="Doanh thu theo thời gian">
          <table>
            <thead>
              <tr>
                <th>Thời gian</th>
                <th className="rp-num">Đơn</th>
                <th className="rp-num">Doanh thu</th>
              </tr>
            </thead>
            <tbody>
              {series
                .filter((point) => point.orders)
                .map((point) => (
                  <tr key={point.date}>
                    <td>{longDate(point.date)}</td>
                    <td className="rp-num">{point.orders}</td>
                    <td className="rp-num">{money(point.revenue)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
