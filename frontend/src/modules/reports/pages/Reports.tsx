import { useCallback, useEffect, useRef, useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../../../shared/auth/AuthProvider";
import { money } from "../../../shared/ui/format";
import { toProblem } from "../../cart-checkout/services/cartApi";
import { Pager } from "../../orders/components/OrderParts";
import "../../orders/orders.css";
import { toQuery } from "../../orders/services/orderLogic";
import exportIcon from "../assets/export.svg";
import { OrderMix } from "../components/OrderMix";
import { Ranking } from "../components/Ranking";
import { Panel } from "../components/ReportParts";
import { RushHours } from "../components/RushHours";
import { SalesChart } from "../components/SalesChart";
import { Scoreboard } from "../components/Scoreboard";
import { WeekCompare } from "../components/WeekCompare";
import "../reports.css";
import { downloadCsv, fetchSales, fetchStock, type SalesReport, type StockPage } from "../services/reportApi";
import { EXPORTS, longDate, presets, rangeProblem, shopToday, type ExportType, type Range } from "../services/reportLogic";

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
  const main = options.filter(({ label }) => MAIN_PRESETS.test(label)).sort((a, b) => b.range.from.localeCompare(a.range.from));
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
              <button key={label} type="button" aria-pressed={isOn(range)} onClick={() => { choose(range); setCustom(false); }}>{label}</button>
            ))}
            <button type="button" className={isCustom ? "is-on" : undefined} aria-expanded={custom} aria-controls="rp-custom" onClick={() => setCustom(!custom)}>Tùy chọn</button>
          </div>
          <a className="rp-download" href="#rp-export"><img src={exportIcon} alt="" /> Xuất báo cáo</a>
        </div>
      </div>
      {custom && (
        <div className="rp-filters" id="rp-custom">
          <div className="rp-switch" role="group" aria-label="Khoảng thời gian khác">
            {options.filter(({ label }) => !MAIN_PRESETS.test(label)).map(({ label, range }) => (
              <button key={label} type="button" aria-pressed={isOn(range)} onClick={() => choose(range)}>{label}</button>
            ))}
          </div>
          <label>Từ ngày<input type="date" className="input" value={from} onChange={(e) => choose({ from: e.target.value, to })} /></label>
          <label>Đến ngày<input type="date" className="input" value={to} onChange={(e) => choose({ from, to: e.target.value })} /></label>
        </div>
      )}
      {wrong ? <p className="rp-alert" role="alert">{wrong}</p> : <Results key={`${from}_${to}`} from={from} to={to} />}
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
      .then((next) => { if (current) { setReport(next); setProblem(""); } })
      .catch((e) => { if (current) setProblem(toProblem(e).message); });
    return () => { current = false; };
  }, [from, to]);
  useEffect(load, [load]);

  if (problem) return <p className="rp-alert" role="alert">{problem} <button type="button" onClick={load}>Tải lại</button></p>;
  if (!report) return <p role="status">Đang tải báo cáo…</p>;
  const { revenue, orders, series } = report;
  const { needs_refund, refunded, partial_refund } = orders.excluded;
  /** The order page counts days the same way, so the list has exactly the orders counted here. */
  const ordersIn = (filter: Record<string, string>) => `/admin/orders?${toQuery({ ...filter, from, to })}`;

  return (
    <>
      <div className="rp-row is-wide-first">
        <Scoreboard report={report} />
        <OrderMix orders={orders} linkTo={ordersIn} />
      </div>
      {(needs_refund.orders > 0 || refunded.orders > 0 || partial_refund.orders > 0) && (
        <div className="rp-refunds">
          {needs_refund.orders > 0 && <p className="rp-note rp-warn"><Link to={ordersIn({ queue: "needs_refund" })}>{needs_refund.orders} đơn đã hủy nhưng chưa hoàn tiền</Link>: {money(needs_refund.total)}.</p>}
          {refunded.orders > 0 && <p className="rp-note">{refunded.orders} đơn đã hoàn tiền: {money(refunded.total)}.</p>}
          {partial_refund.orders > 0 && <p className="rp-note rp-warn">{partial_refund.orders} đơn hoàn một phần, tổng {money(partial_refund.total)}, chưa tính vào doanh thu. Cần đối soát với Stripe.</p>}
        </div>
      )}
      <div className="rp-row">
        <RushHours grid={report.rush_hours} delivery={report.delivery} />
        <WeekCompare weeks={report.weeks} />
      </div>
      <Ranking leaders={report.leaders} goods={revenue.goods} />
      <div className="rp-split is-flipped">
        <Panel title="Cách tính doanh thu">
          <dl className="rp-sum">
            <div><dt>Tiền hàng</dt><dd>{money(revenue.goods)}</dd></div>
            <div><dt>Giảm giá</dt><dd>{revenue.discount ? "−" : ""}{money(revenue.discount)}</dd></div>
            <div><dt>Phí giao hàng</dt><dd>{money(revenue.shipping)}</dd></div>
            <div className="is-total"><dt>Doanh thu</dt><dd>{money(revenue.total)}</dd></div>
          </dl>
          <p className="rp-note">Gồm đơn đã hoàn thành và đã thanh toán, tính theo ngày hoàn thành. Không gồm đơn hủy, đơn hoàn tiền. Doanh thu không phải lợi nhuận vì shop chưa quản lý giá vốn.</p>
        </Panel>
        <section className="rp-panel">
          <header>
            <h2>Diễn biến trong kỳ</h2>
            <div className="rp-switch is-teal" role="group" aria-label="Số liệu trên biểu đồ">
              <button type="button" aria-pressed={metric === "revenue"} onClick={() => setMetric("revenue")}>Doanh thu</button>
              <button type="button" aria-pressed={metric === "orders"} onClick={() => setMetric("orders")}>Số đơn</button>
            </div>
          </header>
          <SalesChart series={series} metric={metric} />
        </section>
      </div>
      <Stock from={from} to={to} />
      <Export from={from} to={to} />
    </>
  );
}

function Stock({ from, to }: Range) {
  const [low, setLow] = useState(false);
  const [page, setPage] = useState(1);
  const [stock, setStock] = useState<StockPage | null>(null);
  const [problem, setProblem] = useState("");
  const latest = useRef(0);
  const load = useCallback(() => {
    const ticket = ++latest.current;
    fetchStock({ from, to }, low, page)
      .then((next) => { if (ticket === latest.current) { setStock(next); setProblem(""); } })
      .catch((e) => { if (ticket === latest.current) setProblem(toProblem(e).message); });
  }, [from, to, low, page]);
  useEffect(load, [load]);

  return (
    <Panel title="Tồn kho">
      <p className="rp-note">Số tồn là hiện tại. Cột nhập và xuất tính từ {longDate(from)} đến {longDate(to)}.</p>
      <label className="rp-check">
        <input type="checkbox" checked={low} onChange={(e) => { setLow(e.target.checked); setPage(1); }} />
        Chỉ hiện hàng sắp hết{stock ? ` (${stock.low_count})` : ""}
      </label>
      {problem && <p className="rp-alert" role="alert">{problem} <button type="button" onClick={load}>Tải lại</button></p>}
      {!stock && !problem && <p role="status">Đang tải tồn kho…</p>}
      {stock && !problem && (stock.data.length ? (
        <div className="rp-table" tabIndex={0} role="region" aria-label="Tồn kho, cuộn ngang được">
          <table>
            <thead>
              <tr><th>Sản phẩm</th><th className="rp-num">Bán được</th><th className="rp-num">Đang giữ</th><th className="rp-num">Tối thiểu</th><th className="rp-num">Nhập</th><th className="rp-num">Xuất</th></tr>
            </thead>
            <tbody>
              {stock.data.map((row) => (
                <tr key={row.sku}>
                  <td><strong>{row.product}</strong><small>{[row.variant, row.sku, !row.selling && "ngừng bán"].filter(Boolean).join(", ")}</small></td>
                  <td className="rp-num"><strong>{row.sellable}</strong>{row.low && <small className="rp-warn">Sắp hết</small>}</td>
                  <td className="rp-num">{row.reserved}</td>
                  <td className="rp-num">{row.min_stock}</td>
                  <td className="rp-num">{row.moved_in}</td>
                  <td className="rp-num">{row.moved_out}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p className="rp-empty">{low ? "Không có sản phẩm nào sắp hết." : "Chưa có dữ liệu tồn kho."}</p>)}
      {stock && <Pager page={stock.current_page} last={stock.last_page} onPage={setPage} />}
    </Panel>
  );
}

function Export({ from, to }: Range) {
  const [type, setType] = useState<ExportType>("revenue");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const download = async () => {
    setBusy(true);
    setMessage(null);
    try {
      await downloadCsv(type, { from, to });
      setMessage({ ok: true, text: "Đã tải file CSV." });
    } catch (e) {
      setMessage({ ok: false, text: toProblem(e).message });
    } finally {
      setBusy(false);
    }
  };
  return (
    <Panel title="Xuất CSV">
      <div className="rp-export" id="rp-export">
        <label>Nội dung
          <select className="input" value={type} onChange={(e) => { setType(e.target.value as ExportType); setMessage(null); }}>
            {Object.entries(EXPORTS).map(([id, { label }]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
        <button type="button" className="btn-primary" disabled={busy} onClick={download}>{busy ? "Đang xuất…" : "Tải file CSV"}</button>
      </div>
      {message && <p className={message.ok ? "rp-note" : "rp-alert"} role={message.ok ? "status" : "alert"}>{message.text}</p>}
    </Panel>
  );
}
