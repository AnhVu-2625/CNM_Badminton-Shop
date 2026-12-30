import { TrendingDown, TrendingUp } from "lucide-react";
import { money } from "../../../shared/ui/format";
import courtCentre from "../assets/court-centre.svg";
import courtInner from "../assets/court-inner.svg";
import courtNet from "../assets/court-net.svg";
import courtOuter from "../assets/court-outer.svg";
import type { SalesReport } from "../services/reportApi";
import { change, linePoints, longDate, percent, shortDate, shortMoney, signedPercent } from "../services/reportLogic";

/** Headline numbers of the period on the dark board, with the revenue of the last weeks as a line. */
export function Scoreboard({ report: { revenue, previous, orders, weeks } }: { report: SalesReport }) {
  const growth = change(revenue.total, previous.revenue.total);
  const averageGrowth = change(revenue.average, previous.revenue.average);
  const before = `${longDate(previous.from)} đến ${longDate(previous.to)}`;
  const best = Math.max(...weeks.map((week) => week.revenue));
  // Percentages of the plot, inset so the first and last dots are not cut off.
  const points = linePoints(
    weeks.map((week) => week.revenue),
    92,
    70,
  ).map(([x, y]) => [x + 4, y + 12]);
  const line = points.map((point) => point.join(",")).join(" ");
  return (
    <section className="rp-board">
      <div className="rp-court" aria-hidden="true">
        <img src={courtOuter} alt="" />
        <img src={courtNet} alt="" />
        <img src={courtCentre} alt="" />
        <img src={courtInner} alt="" />
      </div>
      <div>
        <h2>Bảng điểm doanh thu</h2>
        <p className="rp-score">
          {money(revenue.total)}
          {growth !== null && (
            <span className="rp-delta">
              {growth < 0 ? <TrendingDown size={14} /> : <TrendingUp size={14} />}
              {signedPercent(growth)}
            </span>
          )}
        </p>
        <p>
          {previous.revenue.total > 0 ? (
            <>
              Bằng <em>{percent(revenue.total, previous.revenue.total)}</em> kỳ trước, {before}.
            </>
          ) : (
            <>Kỳ trước, {before}, chưa có doanh thu.</>
          )}
        </p>
      </div>
      <div className="rp-spark">
        <p>
          <span>Nhịp doanh thu {weeks.length} tuần</span>
          <b>Đỉnh: {shortMoney(best)}/tuần</b>
        </p>
        <div
          role="img"
          aria-label={`Doanh thu từng tuần: ${weeks.map((week) => `${shortDate(week.from)} ${shortMoney(week.revenue)}`).join(", ")}.`}
        >
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <line x1="2.5" y1="82" x2="97.5" y2="82" />
            <polygon points={`4,94 ${line} 96,94`} />
            <polyline points={line} />
          </svg>
          {points.map(([x, y], i) => (
            <i key={weeks[i].from} style={{ left: `${x}%`, top: `${y}%` }} />
          ))}
        </div>
      </div>
      <dl>
        <div>
          <dt>Đơn hoàn tất</dt>
          <dd>
            {revenue.orders}
            <small>đã thu tiền</small>
          </dd>
        </div>
        <div>
          <dt>Đơn đặt trong kỳ</dt>
          <dd>
            {orders.total}
            {orders.total > 0 && <small>{percent(orders.by_status.completed ?? 0, orders.total)} đã xong</small>}
          </dd>
        </div>
        <div>
          <dt>Giá trị đơn TB</dt>
          <dd title={money(revenue.average)}>
            {shortMoney(revenue.average)}
            {averageGrowth !== null && <small>{signedPercent(averageGrowth)}</small>}
          </dd>
        </div>
      </dl>
    </section>
  );
}
