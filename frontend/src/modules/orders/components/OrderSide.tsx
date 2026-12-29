import type { StaffOrder } from "../services/orderApi";
import { addressText, PAYMENT_METHOD, PAYMENT_STATUS } from "../services/orderLogic";
import { OrderTotals } from "./OrderParts";

type Props = {
  order: StaffOrder;
  /** Who the order can be given to, or null when the reader cannot reassign it. */
  staff: { id: number; name: string }[] | null;
  busy: boolean;
  onAssign: (userId: number | null) => void;
};

/** Money, person in charge, customer, payment and parcel, next to the order's lines. */
export function OrderSide({ order, staff, busy, onAssign }: Props) {
  return (
    <aside className="od-side">
      <OrderTotals order={order} />
      <section>
        <h2>Phụ trách</h2>
        <Assignee order={order} staff={staff} busy={busy} onAssign={onAssign} />
      </section>
      <section>
        <h2>Khách hàng</h2>
        <p>
          <strong>{order.customer_name}</strong>
          {order.customer_phone && (
            <>
              <br />
              <a href={`tel:${order.customer_phone}`}>{order.customer_phone}</a>
            </>
          )}
          {order.customer_email && (
            <>
              <br />
              {order.customer_email}
            </>
          )}
          <br />
          {addressText(order.shipping_address)}
        </p>
        {order.note && <p>Ghi chú của khách: {order.note}</p>}
      </section>
      <section>
        <h2>Thanh toán</h2>
        <p>
          {PAYMENT_METHOD[order.payment_method]}
          <br />
          {PAYMENT_STATUS[order.payment_status]}
        </p>
      </section>
      {order.shipment && (
        <section>
          <h2>Vận chuyển</h2>
          <p>
            {order.shipment.carrier}
            {order.shipment.tracking_code && (
              <>
                <br />
                Mã vận đơn {order.shipment.tracking_code}
              </>
            )}
          </p>
        </section>
      )}
    </aside>
  );
}

function Assignee({ order: { assignee }, staff, busy, onAssign }: Props) {
  if (!staff) return <p>{assignee?.name ?? "Chưa có ai nhận đơn này."}</p>;
  const isListed = !assignee || staff.some((person) => person.id === assignee.id);
  return (
    <>
      <select
        className="input"
        aria-label="Nhân viên phụ trách"
        disabled={busy}
        value={assignee?.id ?? ""}
        onChange={(e) => onAssign(e.target.value ? Number(e.target.value) : null)}
      >
        <option value="">Chưa phân công</option>
        {!isListed && <option value={assignee.id}>{assignee.name}</option>}
        {staff.map((person) => (
          <option key={person.id} value={person.id}>
            {person.name}
          </option>
        ))}
      </select>
      {assignee?.available === false && (
        <p className="od-warn">Người này không còn xử lý đơn được. Hãy giao cho nhân viên khác.</p>
      )}
    </>
  );
}
