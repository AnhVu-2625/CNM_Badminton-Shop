import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { money } from "../../../shared/ui/format";
import { dateTime, statusLabel } from "../../orders/services/orderLogic";
import type { ApprovalBrief, LowStock, OrderBrief, TopProduct } from "../services/reportApi";

export function Panel({ title, link, children }: { title: string; link?: { to: string; label: string }; children: ReactNode }) {
  return (
    <section className="rp-panel">
      <header><h2>{title}</h2>{link && <Link to={link.to}>{link.label}</Link>}</header>
      {children}
    </section>
  );
}

/** Work waiting for someone. Rows with nothing to do stay visible but quiet. */
export function WorkList({ items }: { items: { label: string; count: number; to: string; urgent?: boolean }[] }) {
  return (
    <ul className="rp-work">
      {items.map((item) => (
        <li key={item.label} className={!item.count ? "is-zero" : item.urgent ? "is-urgent" : ""}>
          <Link to={item.to}><b>{item.count}</b>{item.label}</Link>
        </li>
      ))}
    </ul>
  );
}

export function OrderList({ orders, empty }: { orders: OrderBrief[]; empty: string }) {
  if (!orders.length) return <p className="rp-empty">{empty}</p>;
  return (
    <ul className="rp-list">
      {orders.map((order) => (
        <li key={order.id}>
          <div>
            <Link to={`/admin/orders/${order.id}`}>{order.code}</Link>
            <small>{order.customer_name}, {dateTime(order.created_at)}</small>
            {order.cancel_requested && <small className="rp-warn">Khách yêu cầu hủy</small>}
          </div>
          <div className="rp-side">
            <strong>{money(Number(order.total))}</strong>
            <span className={`od-tag is-${order.awaiting_payment ? "unpaid" : order.status}`}>{statusLabel(order)}</span>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function LowStockList({ stock }: { stock: LowStock }) {
  if (!stock.count) return <p className="rp-empty">Không có sản phẩm nào sắp hết.</p>;
  return (
    <ul className="rp-list">
      {stock.list.map((item) => (
        <li key={item.sku}>
          <div><strong>{item.product}</strong><small>{[item.variant, item.sku].filter(Boolean).join(", ")}</small></div>
          <div className="rp-side"><strong className="rp-warn">{item.sellable > 0 ? `Còn ${item.sellable}` : "Hết hàng"}</strong><small>Tối thiểu {item.min_stock}</small></div>
        </li>
      ))}
    </ul>
  );
}

const REQUEST_TYPE: Record<string, string> = { create: "Thêm mới", update: "Chỉnh sửa", delete: "Ngừng bán" };
const REQUEST_STATUS: Record<string, string> = { pending: "Chờ duyệt", approved: "Đã duyệt", rejected: "Từ chối", cancelled: "Đã rút" };
const REQUEST_TAG: Record<string, string> = { pending: "pending", approved: "completed", rejected: "cancelled" };

export function ApprovalList({ requests, empty, own = false }: { requests: ApprovalBrief[]; empty: string; own?: boolean }) {
  if (!requests.length) return <p className="rp-empty">{empty}</p>;
  return (
    <ul className="rp-list">
      {requests.map((request) => (
        <li key={request.id}>
          <div>
            <strong>{request.name}</strong>
            <small>{[REQUEST_TYPE[request.type], !own && request.submitter, dateTime(request.at)].filter(Boolean).join(", ")}</small>
            {own && request.status === "rejected" && request.reason && <small>Lý do: {request.reason}</small>}
          </div>
          <span className={`od-tag is-${REQUEST_TAG[request.status] ?? ""}`}>{REQUEST_STATUS[request.status] ?? request.status}</span>
        </li>
      ))}
    </ul>
  );
}

export function TopProducts({ products }: { products: TopProduct[] }) {
  if (!products.length) return <p className="rp-empty">Chưa có sản phẩm nào được bán.</p>;
  const most = products[0].quantity;
  return (
    <ol className="rp-top">
      {products.map((product) => (
        <li key={`${product.product_id}-${product.name}`}>
          <span>{product.name}</span>
          <strong>{product.quantity} đã bán</strong>
          <i style={{ width: `${(product.quantity / most) * 100}%` }} />
          <small>{money(product.sales)} trong {product.orders} đơn</small>
        </li>
      ))}
    </ol>
  );
}
