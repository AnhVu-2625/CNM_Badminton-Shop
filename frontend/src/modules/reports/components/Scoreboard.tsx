import { money } from "../../../shared/ui/format";
import type { SalesReport } from "../services/reportApi";
import { linePoints, longDate } from "../services/reportLogic";

const WIDTH = 600, HEIGHT = 80;

/** Headline numbers of the period on the dark board, with the revenue line behind them. */
export function Scoreboard({ report: { revenue, orders, series } }: { report: SalesReport }) {
  const best = series.reduce((top, point) => (point.revenue > top.revenue ? point : top), series[0]);
  const points = linePoints(series.map((point) => point.revenue), WIDTH, HEIGHT);
  const line = points.map((point) => point.map((n) => n.toFixed(1)).join(",")).join(" ");
  return (
    <section className="rp-board">
      <svg className="rp-court" viewBox="0 0 220 240" aria-hidden="true"><path d="M1 1H219V239H1ZM25 25H195V215H25ZM110 1V239M1 120H219" /></svg>
      <h2>Bảng điểm doanh thu</h2>
      <p className="rp-hero">{money(revenue.total)}</p>
      <p>Từ đơn đã hoàn thành và đã thanh toán.</p>
      {best?.revenue > 0 && (
        <div className="rp-spark">
          <p><span>Nhịp doanh thu trong kỳ</span><span>Đỉnh: {money(best.revenue)}, {longDate(best.date)}</span></p>
          <svg viewBox={`0 -4 ${WIDTH} ${HEIGHT + 8}`} preserveAspectRatio="none" aria-hidden="true">
            <polygon points={`0,${HEIGHT} ${line} ${WIDTH},${HEIGHT}`} />
            <polyline points={line} />
          </svg>
        </div>
      )}
      <dl>
        <div><dt>Đơn hoàn thành</dt><dd>{revenue.orders}</dd></div>
        <div><dt>Đơn đặt trong kỳ</dt><dd>{orders.total}</dd></div>
        <div><dt>Giá trị đơn TB</dt><dd>{money(revenue.average)}</dd></div>
      </dl>
    </section>
  );
}
