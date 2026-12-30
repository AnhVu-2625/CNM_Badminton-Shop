import { useCallback, useEffect, useState } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../../../shared/auth/AuthProvider";
import { toProblem } from "../../cart-checkout/services/cartApi";
import "../../orders/orders.css";
import { toQuery } from "../../orders/services/orderLogic";
import exportIcon from "../assets/export.svg";
import { CsvDownload } from "../components/CsvDownload";
import { OrderMix } from "../components/OrderMix";
import { Ranking } from "../components/Ranking";
import { RefundNotes, RevenueFormula } from "../components/RevenueNotes";
import { RushHours } from "../components/RushHours";
import { SalesChart } from "../components/SalesChart";
import { Scoreboard } from "../components/Scoreboard";
import { StockTable } from "../components/StockTable";
import { WeekCompare } from "../components/WeekCompare";
import "../reports.css";
import { fetchSales, type SalesReport } from "../services/reportApi";
import { presets, rangeProblem, shopToday, type Range } from "../services/reportLogic";

export function Reports() {
  const { user } = useAuth();
  // Employees share the admin area but not the shop's revenue. The API refuses them as well.
  return user?.roles.includes("ADMIN") ? <ReportPage /> : <Navigate to="/admin" replace />;
}

/** Shown on the page itself; the other presets are under "Tùy chọn". */
const MAIN_PRESETS = /^(7 ngày|30 ngày|Quý )/;

function ReportPage() {
  const [params, setParams] = useSearchParams();
  const options = presets(shopToday());
  const usual = options.find(({ label }) => label === "30 ngày")!.range;
  const from = params.get("from") ?? usual.from;
  const to = params.get("to") ?? usual.to;
  const wrong = rangeProblem({ from, to });
  const choose = (range: Range) => setParams(range, { replace: true });
  const isOn = (range: Range) => range.from === from && range.to === to;
  const main = options
    .filter(({ label }) => MAIN_PRESETS.test(label))
    .sort((a, b) => b.range.from.localeCompare(a.range.from));
  const isCustom = !main.some(({ range }) => isOn(range));
  const [custom, setCustom] = useState(isCustom);

  return (
    <div className="rp-page rp-hub">
      <div className="rp-title">
        <div>
          <h1>Trung tâm Hiệu suất Sân & Kho</h1>
          <p className="rp-lead">Bảng điểm kinh doanh, khung giờ đặt hàng và tồn kho thực tế của shop.</p>
        </div>
        <div className="rp-actions">
          <div className="rp-switch" role="group" aria-label="Khoảng thời gian thống kê">
            {main.map(({ label, range }) => (
              <button
                key={label}
                type="button"
                aria-pressed={isOn(range)}
                onClick={() => {
                  choose(range);
                  setCustom(false);
                }}
              >
                {label}
              </button>
            ))}
            <button
              type="button"
              className={isCustom ? "is-on" : undefined}
              aria-expanded={custom}
              aria-controls="rp-custom"
              onClick={() => setCustom(!custom)}
            >
              Tùy chọn
            </button>
          </div>
          <a className="rp-download" href="#rp-export">
            <img src={exportIcon} alt="" /> Xuất báo cáo
          </a>
        </div>
      </div>
      {custom && (
        <div className="rp-filters" id="rp-custom">
          <div className="rp-switch" role="group" aria-label="Khoảng thời gian khác">
            {options
              .filter(({ label }) => !MAIN_PRESETS.test(label))
              .map(({ label, range }) => (
                <button key={label} type="button" aria-pressed={isOn(range)} onClick={() => choose(range)}>
                  {label}
                </button>
              ))}
          </div>
          <label>
            Từ ngày
            <input type="date" className="input" value={from} onChange={(e) => choose({ from: e.target.value, to })} />
          </label>
          <label>
            Đến ngày
            <input type="date" className="input" value={to} onChange={(e) => choose({ from, to: e.target.value })} />
          </label>
        </div>
      )}
      {wrong ? (
        <p className="rp-alert" role="alert">
          {wrong}
        </p>
      ) : (
        <Results key={`${from}_${to}`} from={from} to={to} />
      )}
    </div>
  );
}

function Results({ from, to }: Range) {
  const [report, setReport] = useState<SalesReport | null>(null);
  const [problem, setProblem] = useState("");
  const [metric, setMetric] = useState<"revenue" | "orders">("revenue");
  const load = useCallback(() => {
    let current = true;
    fetchSales({ from, to })
      .then((next) => {
        if (current) {
          setReport(next);
          setProblem("");
        }
      })
      .catch((e) => {
        if (current) setProblem(toProblem(e).message);
      });
    return () => {
      current = false;
    };
  }, [from, to]);
  useEffect(load, [load]);

  if (problem)
    return (
      <p className="rp-alert" role="alert">
        {problem}{" "}
        <button type="button" onClick={load}>
          Tải lại
        </button>
      </p>
    );
  if (!report) return <p role="status">Đang tải báo cáo…</p>;
  const { revenue, orders, series } = report;
  /** The order page counts days the same way, so the list has exactly the orders counted here. */
  const ordersIn = (filter: Record<string, string>) => `/admin/orders?${toQuery({ ...filter, from, to })}`;

  return (
    <>
      <div className="rp-row is-wide-first">
        <Scoreboard report={report} />
        <OrderMix orders={orders} linkTo={ordersIn} />
      </div>
      <RefundNotes excluded={orders.excluded} refundsUrl={ordersIn({ queue: "needs_refund" })} />
      <div className="rp-row">
        <RushHours grid={report.rush_hours} delivery={report.delivery} />
        <WeekCompare weeks={report.weeks} />
      </div>
      <Ranking leaders={report.leaders} goods={revenue.goods} />
      <div className="rp-split is-flipped">
        <RevenueFormula revenue={revenue} />
        <section className="rp-panel">
          <header>
            <h2>Diễn biến trong kỳ</h2>
            <div className="rp-switch is-teal" role="group" aria-label="Số liệu trên biểu đồ">
              <button type="button" aria-pressed={metric === "revenue"} onClick={() => setMetric("revenue")}>
                Doanh thu
              </button>
              <button type="button" aria-pressed={metric === "orders"} onClick={() => setMetric("orders")}>
                Số đơn
              </button>
            </div>
          </header>
          <SalesChart series={series} metric={metric} />
        </section>
      </div>
      <StockTable from={from} to={to} />
      <CsvDownload from={from} to={to} />
    </>
  );
}
