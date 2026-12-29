import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { money } from "../../../shared/ui/format";
import { dateTime } from "../../orders/services/orderLogic";
import type { ApprovalBrief, TopProduct } from "../services/reportApi";

export function Panel({ title, link, children }: { title: string; link?: { to: string; label: string }; children: ReactNode }) {
  return (
    <section className="rp-panel">
      <header><h2>{title}</h2>{link && <Link to={link.to}>{link.label}</Link>}</header>
      {children}
    </section>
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
