import { Link } from "react-router-dom";
import { Tag, type Tone } from "../../../shared/admin/AdminKit";
import { money } from "../../../shared/ui/format";
import type { StaffOrder } from "../services/orderApi";
import {
  CHANNELS,
  dateTime,
  itemCount,
  PAYMENT_METHOD,
  PAYMENT_STATUS,
  placeText,
  statusLabel,
} from "../services/orderLogic";

const TONES: Record<string, Tone> = {
  pending: "amber",
  confirmed: "blue",
  processing: "blue",
  shipping: "teal",
  completed: "green",
  cancelled: "red",
};

type Props = {
  /** The order being confirmed right now, if any. */
  busy: number | null;
  onConfirm: (order: StaffOrder) => void;
};

export function OrderTable({ orders, ...row }: Props & { orders: StaffOrder[] }) {
  return (
    <div className="ak-scroll" tabIndex={0} role="region" aria-label="Bảng đơn hàng, cuộn ngang được">
      <table className="ak-table">
        <thead>
          <tr>
            <th>Mã đơn / Thời gian</th>
            <th>Khách hàng</th>
            <th>Trạng thái</th>
            <th>Thanh toán</th>
            <th>Tổng tiền</th>
            <th>Thao tác</th>
          </tr>
        </thead>
        <tbody>
          {orders.map((order) => (
            <OrderRow key={order.id} order={order} {...row} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function OrderRow({ order, busy, onConfirm }: Props & { order: StaffOrder }) {
  const waiting = order.status === "pending" && order.next.includes("confirmed");
  const hasLostStaff = order.assignee?.available === false && order.next.length > 0;
  return (
    <tr className={waiting ? "is-new" : undefined}>
      <td>
        <Link className="ak-code" to={`/admin/orders/${order.id}`}>
          {order.code}
        </Link>
        <small>
          {dateTime(order.created_at)} • {CHANNELS[order.source]}
        </small>
      </td>
      <td>
        <strong>{order.customer_name}</strong>
        <small>{placeText(order)}</small>
      </td>
      <td>
        <Tag tone={order.awaiting_payment ? "grey" : (TONES[order.status] ?? "grey")}>{statusLabel(order)}</Tag>
        {order.late && <small className="is-low">{order.late}</small>}
        {order.cancel_requested_at && <small className="is-low">Khách yêu cầu hủy</small>}
        {order.assignee && (
          <small>
            {order.assignee.name}
            {hasLostStaff && " (không còn xử lý đơn)"}
          </small>
        )}
      </td>
      <td>
        {PAYMENT_STATUS[order.payment_status]}
        {order.needs_refund ? (
          <small className="is-low">Cần hoàn tiền</small>
        ) : (
          <small>{PAYMENT_METHOD[order.payment_method]}</small>
        )}
      </td>
      <td>
        <strong>{money(Number(order.total))}</strong>
        <small>{itemCount(order.items)} sản phẩm</small>
      </td>
      <td>
        {waiting ? (
          <button
            type="button"
            className="ak-button is-primary is-small"
            aria-label={`Duyệt đơn ${order.code}`}
            disabled={busy !== null}
            onClick={() => onConfirm(order)}
          >
            {busy === order.id ? "Đang duyệt…" : "Duyệt đơn"}
          </button>
        ) : (
          <Link className="ak-button is-small" aria-label={`Chi tiết ${order.code}`} to={`/admin/orders/${order.id}`}>
            Chi tiết
          </Link>
        )}
      </td>
    </tr>
  );
}
