import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { money } from "../../../shared/ui/format";
import { toProblem } from "../../cart-checkout/services/cartApi";
import "../../orders/orders.css";
import { queueLink } from "../../orders/services/orderLogic";
import moneyIcon from "../assets/dash-money.svg";
import pendingIcon from "../assets/dash-pending.svg";
import plusIcon from "../assets/dash-plus.svg";
import queueIcon from "../assets/dash-queue.svg";
import searchIcon from "../assets/dash-search.svg";
import warningIcon from "../assets/dash-warning.svg";
import { ActivityFeed } from "../components/ActivityFeed";
import { DeliveryStation } from "../components/DeliveryStation";
import { LowStock } from "../components/LowStock";
import { OrderQueue } from "../components/OrderQueue";
import { ApprovalList, TopProducts } from "../components/ReportParts";
import { SalesChart } from "../components/SalesChart";
import "../reports.css";
import "../dashboard.css";
import { fetchDashboard, type AdminStats, type StaffStats } from "../services/reportApi";
import { change, shortMoney, signedPercent } from "../services/reportLogic";

const REFRESH = 60_000;

export function AdminDashboard() {
  const [stats, setStats] = useState<AdminStats | StaffStats | null>(null);
  const [version, setVersion] = useState(0);
  const [problem, setProblem] = useState("");
  const load = useCallback(() => {
    fetchDashboard()
      .then((next) => { setStats(next); setProblem(""); })
      .catch((e) => setProblem(toProblem(e).message));
    setVersion((n) => n + 1);
  }, []);
  useEffect(() => {
    load();
    const timer = setInterval(() => { if (!document.hidden) load(); }, REFRESH);
    // Orders arrive while the tab is in the background: refresh when the reader comes back.
    window.addEventListener("focus", load);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", load);
    };
  }, [load]);

  const orders = stats?.orders;
  return (
    <div className="rp-page rp-hub rp-ops">
      <header className="rp-top-bar">
        <div>
          <h1>Điều hành cửa hàng</h1>
          {orders && <span className="rp-live">{orders.delivery.moving} đơn đang giao</span>}
        </div>
        <div>
          {orders && <OrderSearch />}
          {stats?.can_sell && <Link className="rp-download" to="/admin/counter"><img src={plusIcon} alt="" />Tạo đơn tại quầy</Link>}
        </div>
      </header>
      {problem && <p className="rp-alert" role="alert">{problem} <button type="button" onClick={load}>Tải lại</button></p>}
      {!stats && !problem && <p role="status">Đang tải số liệu…</p>}
      {stats && (
        <>
          <Cards stats={stats} />
          <Attention stats={stats} />
          {orders && (
            <div className="rp-row is-wide-first">
              <OrderQueue version={version} onChanged={load} />
              <DeliveryStation delivery={orders.delivery} />
            </div>
          )}
          <div className="rp-row is-even">
            {stats.low_stock && <LowStock stock={stats.low_stock} />}
            {(orders || stats.low_stock) && <ActivityFeed entries={stats.activity} />}
          </div>
          {stats.role === "admin" ? <Month stats={stats} /> : <OwnRequests stats={stats} />}
        </>
      )}
    </div>
  );
}

function OrderSearch() {
  const navigate = useNavigate();
  const [text, setText] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (text.trim()) navigate(`/admin/orders?${new URLSearchParams({ q: text.trim() })}`);
  };
  return (
    <form className="rp-search" role="search" onSubmit={submit}>
      <img src={searchIcon} alt="" />
      <input type="search" aria-label="Tìm mã đơn, tên khách hoặc số điện thoại" placeholder="Tìm mã đơn, tên khách..." value={text} onChange={(e) => setText(e.target.value)} />
    </form>
  );
}

function Card({ label, icon, value, to, children }: { label: string; icon: string; value: string; to: string; children?: ReactNode }) {
  return (
    <Link className="rp-stat" to={to}>
      <p>{label}<img src={icon} alt="" /></p>
      <p><strong>{value}</strong>{children}</p>
    </Link>
  );
}

function Cards({ stats }: { stats: AdminStats | StaffStats }) {
  const { orders, low_stock } = stats;
  const growth = stats.role === "admin" ? change(stats.today.revenue, stats.yesterday.revenue) : null;
  return (
    <div className="rp-stats">
      {orders && (
        <>
          <Card label="Đơn chờ duyệt" icon={pendingIcon} value={`${orders.new} đơn`} to={queueLink("to_confirm")}>
            {orders.awaiting_transfer > 0 && <mark className="is-amber">{orders.awaiting_transfer} chờ tiền</mark>}
          </Card>
          <Card label="Đơn chờ gửi hàng" icon={queueIcon} value={`${orders.delivery.waiting} đơn`} to="/admin/orders?status=confirmed">
            <mark className="is-sky">{orders.delivery.moving} đang giao</mark>
          </Card>
        </>
      )}
      {stats.role === "admin" ? (
        <Card label="Doanh thu hôm nay" icon={moneyIcon} value={stats.today.revenue ? shortMoney(stats.today.revenue) : "0₫"} to="/admin/reports">
          {growth !== null && <mark className={growth < 0 ? "is-red" : "is-green"} title={`Cả ngày hôm qua: ${money(stats.yesterday.revenue)}`}>{signedPercent(growth)}</mark>}
        </Card>
      ) : (
        stats.orders && <Card label="Việc của tôi" icon={pendingIcon} value={`${stats.orders.mine} đơn`} to={queueLink("my_work")} />
      )}
      {low_stock && (
        <Card label="Cảnh báo tồn kho" icon={warningIcon} value={`${low_stock.count} mã`} to="/admin/inventory">
          {low_stock.count > 0 && <mark className="is-red">Cần nhập gấp</mark>}
        </Card>
      )}
    </div>
  );
}

/** Work the cards do not show. Only what is waiting right now appears. */
function Attention({ stats }: { stats: AdminStats | StaffStats }) {
  const items = [
    ...(stats.orders ? [
      { label: "chuyển khoản chờ xác nhận tiền", count: stats.orders.awaiting_transfer, to: queueLink("awaiting_transfer") },
      { label: "yêu cầu hủy đơn", count: stats.orders.cancel_requests, to: queueLink("cancel_requests"), urgent: true },
    ] : []),
    ...(stats.role === "admin" ? [
      { label: "đơn hủy cần hoàn tiền", count: stats.orders.needs_refund, to: queueLink("needs_refund"), urgent: true },
      { label: "đơn chưa ai phụ trách", count: stats.orders.unassigned, to: queueLink("unassigned") },
      { label: "yêu cầu sản phẩm chờ duyệt", count: stats.approvals.pending, to: "/admin/approvals" },
    ] : []),
  ].filter((item) => item.count > 0);
  if (!items.length) return null;
  return (
    <nav className="rp-attention" aria-label="Việc cần chú ý">
      {items.map((item) => <Link key={item.to} className={item.urgent ? "is-urgent" : undefined} to={item.to}><b>{item.count}</b> {item.label}</Link>)}
    </nav>
  );
}

function Month({ stats: { month, top_products } }: { stats: AdminStats }) {
  return (
    <div className="rp-row is-wide-first">
      <section className="rp-card">
        <header>
          <div>
            <h2>Doanh thu tháng này</h2>
            <p>{month.revenue.orders} đơn hoàn thành, {month.orders} đơn đặt mới.</p>
          </div>
          <Link className="rp-ghost is-filled" to="/admin/reports">Xem báo cáo</Link>
        </header>
        <p className="rp-month">{money(month.revenue.total)}</p>
        <SalesChart series={month.series} />
      </section>
      <section className="rp-card">
        <header><h2>Bán chạy tháng này</h2></header>
        <TopProducts products={top_products} />
      </section>
    </div>
  );
}

function OwnRequests({ stats: { orders, low_stock, approvals } }: { stats: StaffStats }) {
  if (!approvals) return orders || low_stock ? null : <p className="rp-empty">Tài khoản của bạn chưa được cấp quyền làm việc nào. Liên hệ Admin để được phân quyền.</p>;
  return (
    <section className="rp-card rp-own">
      <header>
        <div>
          <h2>Kết quả duyệt của tôi</h2>
          <p>{approvals.pending} chờ duyệt, {approvals.approved} đã duyệt, {approvals.rejected} bị từ chối</p>
        </div>
        <Link className="rp-ghost is-filled" to="/admin/approvals">Xem tất cả</Link>
      </header>
      <ApprovalList own requests={approvals.list} empty="Bạn chưa gửi yêu cầu sản phẩm nào." />
    </section>
  );
}
