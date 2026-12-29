import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { money } from "../../../shared/ui/format";
import { queueLink } from "../../orders/services/orderLogic";
import moneyIcon from "../assets/dash-money.svg";
import pendingIcon from "../assets/dash-pending.svg";
import queueIcon from "../assets/dash-queue.svg";
import warningIcon from "../assets/dash-warning.svg";
import type { AdminStats, StaffStats } from "../services/reportApi";
import { change, shortMoney, signedPercent } from "../services/reportLogic";

function Card({
  label,
  icon,
  value,
  to,
  children,
}: {
  label: string;
  icon: string;
  value: string;
  to: string;
  children?: ReactNode;
}) {
  return (
    <Link className="rp-stat" to={to}>
      <p>
        {label}
        <img src={icon} alt="" />
      </p>
      <p>
        <strong>{value}</strong>
        {children}
      </p>
    </Link>
  );
}

/** Headline numbers. Employees only see the parts their permissions cover, and never the revenue. */
export function Cards({ stats }: { stats: AdminStats | StaffStats }) {
  const { orders, low_stock } = stats;
  const growth = stats.role === "admin" ? change(stats.today.revenue, stats.yesterday.revenue) : null;
  return (
    <div className="rp-stats">
      {orders && (
        <>
          <Card label="Đơn chờ duyệt" icon={pendingIcon} value={`${orders.new} đơn`} to={queueLink("to_confirm")}>
            {orders.awaiting_transfer > 0 && <mark className="is-amber">{orders.awaiting_transfer} chờ tiền</mark>}
          </Card>
          <Card
            label="Đơn chờ gửi hàng"
            icon={queueIcon}
            value={`${orders.delivery.waiting} đơn`}
            to="/admin/orders?status=confirmed"
          >
            <mark className="is-sky">{orders.delivery.moving} đang giao</mark>
          </Card>
        </>
      )}
      {stats.role === "admin" ? (
        <Card
          label="Doanh thu hôm nay"
          icon={moneyIcon}
          value={stats.today.revenue ? shortMoney(stats.today.revenue) : "0₫"}
          to="/admin/reports"
        >
          {growth !== null && (
            <mark
              className={growth < 0 ? "is-red" : "is-green"}
              title={`Cả ngày hôm qua: ${money(stats.yesterday.revenue)}`}
            >
              {signedPercent(growth)}
            </mark>
          )}
        </Card>
      ) : (
        stats.orders && (
          <Card label="Việc của tôi" icon={pendingIcon} value={`${stats.orders.mine} đơn`} to={queueLink("my_work")} />
        )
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
export function Attention({ stats }: { stats: AdminStats | StaffStats }) {
  const items = [
    ...(stats.orders
      ? [
          { label: "đơn trễ hạn xử lý", count: stats.orders.late, to: queueLink("late"), urgent: true },
          {
            label: "chuyển khoản chờ xác nhận tiền",
            count: stats.orders.awaiting_transfer,
            to: queueLink("awaiting_transfer"),
          },
          {
            label: "yêu cầu hủy đơn",
            count: stats.orders.cancel_requests,
            to: queueLink("cancel_requests"),
            urgent: true,
          },
        ]
      : []),
    ...(stats.role === "admin"
      ? [
          {
            label: "đơn hủy cần hoàn tiền",
            count: stats.orders.needs_refund,
            to: queueLink("needs_refund"),
            urgent: true,
          },
          { label: "đơn chưa ai phụ trách", count: stats.orders.unassigned, to: queueLink("unassigned") },
          { label: "yêu cầu sản phẩm chờ duyệt", count: stats.approvals.pending, to: "/admin/approvals" },
        ]
      : []),
  ].filter((item) => item.count > 0);
  if (!items.length) return null;
  return (
    <nav className="rp-attention" aria-label="Việc cần chú ý">
      {items.map((item) => (
        <Link key={item.to} className={item.urgent ? "is-urgent" : undefined} to={item.to}>
          <b>{item.count}</b> {item.label}
        </Link>
      ))}
    </nav>
  );
}
