import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { money } from "../../../shared/ui/format";
import { toProblem } from "../../cart-checkout/services/cartApi";
import "../../orders/orders.css";
import { queueLink } from "../../orders/services/orderLogic";
import { ApprovalList, LowStockList, OrderList, Panel, TopProducts, WorkList } from "../components/ReportParts";
import { SalesChart } from "../components/SalesChart";
import "../reports.css";
import { fetchDashboard, type AdminStats, type StaffStats } from "../services/reportApi";

export function AdminDashboard() {
  const [stats, setStats] = useState<AdminStats | StaffStats | null>(null);
  const [problem, setProblem] = useState("");
  const load = useCallback(() => {
    fetchDashboard()
      .then((next) => { setStats(next); setProblem(""); })
      .catch((e) => setProblem(toProblem(e).message));
  }, []);
  useEffect(() => {
    load();
    // Orders arrive while the tab is in the background: refresh when the reader comes back.
    window.addEventListener("focus", load);
    return () => window.removeEventListener("focus", load);
  }, [load]);

  return (
    <div className="rp-page">
      <div className="rp-title">
        <h1>Tổng quan</h1>
        {stats?.role === "admin" && <Link className="btn-outline" to="/admin/reports">Xem báo cáo</Link>}
      </div>
      {problem && <p className="rp-alert" role="alert">{problem} <button type="button" onClick={load}>Tải lại</button></p>}
      {!stats && !problem && <p role="status">Đang tải số liệu…</p>}
      {stats?.role === "admin" && <AdminView stats={stats} />}
      {stats?.role === "staff" && <StaffView stats={stats} />}
    </div>
  );
}

function AdminView({ stats: { today, month, top_products, orders, low_stock, approvals } }: { stats: AdminStats }) {
  return (
    <>
      <div className="rp-split">
        <section className="rp-panel">
          <header><h2>Doanh thu tháng này</h2></header>
          <p className="rp-hero">{money(month.revenue.total)}</p>
          <p>{month.revenue.orders} đơn hoàn thành, {month.orders} đơn đặt mới. Hôm nay: {money(today.revenue)}, {today.orders} đơn mới.</p>
          <SalesChart series={month.series} />
        </section>
        <Panel title="Cần xử lý">
          <WorkList items={[
            { label: "Đơn chờ xác nhận", count: orders.new, to: queueLink("to_confirm") },
            { label: "Chuyển khoản chờ xác nhận tiền", count: orders.awaiting_transfer, to: queueLink("awaiting_transfer") },
            { label: "Yêu cầu hủy đơn", count: orders.cancel_requests, to: queueLink("cancel_requests"), urgent: true },
            { label: "Đơn hủy cần hoàn tiền", count: orders.needs_refund, to: queueLink("needs_refund"), urgent: true },
            { label: "Đơn chưa ai phụ trách", count: orders.unassigned, to: queueLink("unassigned") },
            { label: "Yêu cầu sản phẩm chờ duyệt", count: approvals.pending, to: "/admin/approvals" },
            { label: "Mặt hàng sắp hết", count: low_stock.count, to: "/admin/inventory" },
          ]} />
        </Panel>
      </div>
      <div className="rp-halves">
        <Panel title="Đơn hàng gần đây" link={{ to: "/admin/orders", label: "Tất cả đơn" }}><OrderList orders={orders.list} empty="Chưa có đơn hàng nào." /></Panel>
        <Panel title="Bán chạy tháng này"><TopProducts products={top_products} /></Panel>
        <Panel title="Sắp hết hàng" link={{ to: "/admin/inventory", label: "Xem kho" }}><LowStockList stock={low_stock} /></Panel>
        <Panel title="Yêu cầu chờ duyệt" link={{ to: "/admin/approvals", label: "Xem tất cả" }}><ApprovalList requests={approvals.list} empty="Không có yêu cầu nào chờ duyệt." /></Panel>
      </div>
    </>
  );
}

function StaffView({ stats: { orders, low_stock, approvals } }: { stats: StaffStats }) {
  const work = [
    ...(orders ? [
      { label: "Đơn mới chờ xác nhận", count: orders.new, to: queueLink("to_confirm") },
      { label: "Đơn của tôi cần xử lý", count: orders.mine, to: queueLink("my_work") },
      { label: "Chuyển khoản chờ xác nhận tiền", count: orders.awaiting_transfer, to: queueLink("awaiting_transfer") },
      { label: "Khách yêu cầu hủy", count: orders.cancel_requests, to: queueLink("cancel_requests"), urgent: true },
    ] : []),
    ...(low_stock ? [{ label: "Mặt hàng sắp hết", count: low_stock.count, to: "/admin/inventory" }] : []),
  ];
  if (!work.length && !approvals) return <p className="rp-empty">Tài khoản của bạn chưa được cấp quyền làm việc nào. Liên hệ Admin để được phân quyền.</p>;
  return (
    <>
      {!!work.length && <Panel title="Cần xử lý"><WorkList items={work} /></Panel>}
      <div className="rp-halves">
        {orders && <Panel title="Đơn cần làm tiếp" link={{ to: "/admin/orders", label: "Tất cả đơn" }}><OrderList orders={orders.list} empty="Bạn đã xử lý hết đơn." /></Panel>}
        {low_stock && <Panel title="Sắp hết hàng" link={{ to: "/admin/inventory", label: "Xem kho" }}><LowStockList stock={low_stock} /></Panel>}
        {approvals && (
          <Panel title="Kết quả duyệt của tôi" link={{ to: "/admin/approvals", label: "Xem tất cả" }}>
            <p className="rp-note">{approvals.pending} chờ duyệt, {approvals.approved} đã duyệt, {approvals.rejected} bị từ chối</p>
            <ApprovalList own requests={approvals.list} empty="Bạn chưa gửi yêu cầu sản phẩm nào." />
          </Panel>
        )}
      </div>
    </>
  );
}
