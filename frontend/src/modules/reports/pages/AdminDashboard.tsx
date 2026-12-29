import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { money } from "../../../shared/ui/format";
import { toProblem } from "../../cart-checkout/services/cartApi";
import "../../orders/orders.css";
import plusIcon from "../assets/dash-plus.svg";
import searchIcon from "../assets/dash-search.svg";
import { ActivityFeed } from "../components/ActivityFeed";
import { Attention, Cards } from "../components/DashboardCards";
import { DeliveryStation } from "../components/DeliveryStation";
import { LowStock } from "../components/LowStock";
import { OrderQueue } from "../components/OrderQueue";
import { ApprovalList, TopProducts } from "../components/ReportParts";
import { SalesChart } from "../components/SalesChart";
import "../reports.css";
import "../dashboard.css";
import { fetchDashboard, type AdminStats, type StaffStats } from "../services/reportApi";

const REFRESH = 60_000;

export function AdminDashboard() {
  const [stats, setStats] = useState<AdminStats | StaffStats | null>(null);
  const [version, setVersion] = useState(0);
  const [problem, setProblem] = useState("");
  const load = useCallback(() => {
    fetchDashboard()
      .then((next) => {
        setStats(next);
        setProblem("");
      })
      .catch((e) => setProblem(toProblem(e).message));
    setVersion((n) => n + 1);
  }, []);
  useEffect(() => {
    load();
    const timer = setInterval(() => {
      if (!document.hidden) load();
    }, REFRESH);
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
          {stats?.can_sell && (
            <Link className="rp-download" to="/admin/counter">
              <img src={plusIcon} alt="" />
              Tạo đơn tại quầy
            </Link>
          )}
        </div>
      </header>
      {problem && (
        <p className="rp-alert" role="alert">
          {problem}{" "}
          <button type="button" onClick={load}>
            Tải lại
          </button>
        </p>
      )}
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
      <input
        type="search"
        aria-label="Tìm mã đơn, tên khách hoặc số điện thoại"
        placeholder="Tìm mã đơn, tên khách..."
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
    </form>
  );
}

function Month({ stats: { month, top_products } }: { stats: AdminStats }) {
  return (
    <div className="rp-row is-wide-first">
      <section className="rp-card">
        <header>
          <div>
            <h2>Doanh thu tháng này</h2>
            <p>
              {month.revenue.orders} đơn hoàn thành, {month.orders} đơn đặt mới.
            </p>
          </div>
          <Link className="rp-ghost is-filled" to="/admin/reports">
            Xem báo cáo
          </Link>
        </header>
        <p className="rp-month">{money(month.revenue.total)}</p>
        <SalesChart series={month.series} />
      </section>
      <section className="rp-card">
        <header>
          <h2>Bán chạy tháng này</h2>
        </header>
        <TopProducts products={top_products} />
      </section>
    </div>
  );
}

function OwnRequests({ stats: { orders, low_stock, approvals } }: { stats: StaffStats }) {
  if (!approvals)
    return orders || low_stock ? null : (
      <p className="rp-empty">Tài khoản của bạn chưa được cấp quyền làm việc nào. Liên hệ Admin để được phân quyền.</p>
    );
  return (
    <section className="rp-card rp-own">
      <header>
        <div>
          <h2>Kết quả duyệt của tôi</h2>
          <p>
            {approvals.pending} chờ duyệt, {approvals.approved} đã duyệt, {approvals.rejected} bị từ chối
          </p>
        </div>
        <Link className="rp-ghost is-filled" to="/admin/approvals">
          Xem tất cả
        </Link>
      </header>
      <ApprovalList own requests={approvals.list} empty="Bạn chưa gửi yêu cầu sản phẩm nào." />
    </section>
  );
}
