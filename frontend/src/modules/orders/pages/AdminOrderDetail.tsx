import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../../../shared/auth/AuthProvider";
import { toProblem } from "../../cart-checkout/services/cartApi";
import { ActionDialog, type DialogField } from "../components/ActionDialog";
import { OrderLines, OrderTotals, StatusTag, StatusTrack, Timeline } from "../components/OrderParts";
import "../orders.css";
import {
  answerCancelRequest, assignOrder, confirmTransfer, fetchOrder, fetchStaff, moveOrder, refundTransfer,
  type MovePayload, type StaffOrder,
} from "../services/orderApi";
import { addressText, dateTime, PAYMENT_METHOD, PAYMENT_STATUS } from "../services/orderLogic";

type Saved = { data: StaffOrder; message: string };
type Action = {
  id: string;
  title: string;
  hint?: string;
  confirm: string;
  danger?: boolean;
  fields: DialogField[];
  run: (id: number, values: Record<string, string>) => Promise<Saved>;
};
const move = (status: MovePayload["status"]) => (id: number, values: Record<string, string>) => moveOrder(id, { status, ...values });
const note: DialogField = { name: "note", label: "Ghi chú nội bộ", multiline: true };

const MOVES: Record<string, Action> = {
  confirmed: { id: "confirmed", title: "Xác nhận đơn", confirm: "Xác nhận đơn", fields: [note], run: move("confirmed") },
  shipping: {
    id: "shipping", title: "Giao cho vận chuyển", confirm: "Chuyển sang đang giao", run: move("shipping"),
    fields: [{ name: "carrier", label: "Đơn vị vận chuyển", required: true }, { name: "tracking_code", label: "Mã vận đơn" }, note],
  },
  completed: {
    id: "completed", title: "Hoàn thành đơn", confirm: "Hoàn thành đơn", fields: [note], run: move("completed"),
    hint: "Chỉ bấm khi khách đã nhận hàng. Đơn COD sẽ được ghi nhận đã thanh toán.",
  },
  cancelled: {
    id: "cancelled", title: "Hủy đơn", confirm: "Hủy đơn", danger: true, run: move("cancelled"),
    hint: "Hàng được trả lại kho. Khách sẽ thấy lý do này.",
    fields: [{ name: "note", label: "Lý do hủy", required: true, multiline: true }],
  },
};
const APPROVE: Action = {
  id: "approve", title: "Đồng ý hủy đơn", confirm: "Đồng ý hủy", danger: true, hint: "Hàng được trả lại kho.",
  fields: [{ name: "note", label: "Lời nhắn cho khách", multiline: true }],
  run: (id, values) => answerCancelRequest(id, true, values.note || ""),
};
const RECEIVED: Action = {
  id: "received", title: "Xác nhận đã nhận tiền", confirm: "Đã nhận đủ tiền", fields: [note],
  hint: "Chỉ bấm khi tiền đã vào tài khoản của shop, đúng số tiền và nội dung là mã đơn.",
  run: (id, values) => confirmTransfer(id, values.note || ""),
};
const REFUND: Action = {
  id: "refund", title: "Ghi nhận đã hoàn tiền", confirm: "Đã hoàn tiền", fields: [note],
  hint: "Chỉ bấm khi đã chuyển trả khách đủ số tiền của đơn.",
  run: (id, values) => refundTransfer(id, values.note || ""),
};
const REJECT: Action = {
  id: "reject", title: "Từ chối hủy đơn", confirm: "Từ chối", hint: "Khách sẽ thấy lý do này.",
  fields: [{ name: "note", label: "Lý do từ chối", required: true, multiline: true }],
  run: (id, values) => answerCancelRequest(id, false, values.note),
};

export function AdminOrderDetail() {
  const { id = "" } = useParams();
  const { user } = useAuth();
  const isAdmin = !!user?.roles.includes("ADMIN");
  const [order, setOrder] = useState<StaffOrder | null>(null);
  const [staff, setStaff] = useState<{ id: number; name: string }[]>([]);
  const [problem, setProblem] = useState("");
  const [message, setMessage] = useState("");
  const [action, setAction] = useState<Action | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    fetchOrder(id).then((next) => { setOrder(next); setProblem(""); }).catch((e) => setProblem(toProblem(e).message));
  }, [id]);
  useEffect(load, [load]);
  useEffect(() => { if (isAdmin) fetchStaff().then(setStaff).catch(() => {}); }, [isAdmin]);

  /** Runs a change and returns the server's reason when it was refused. */
  const save = async (request: () => Promise<Saved>) => {
    setMessage("");
    setBusy(true);
    try {
      const saved = await request();
      setOrder(saved.data);
      setMessage(saved.message);
      setProblem("");
    } catch (e) {
      const failure = toProblem(e);
      if (failure.status === 409) load(); // Someone else changed the order: show how it is now.
      return failure.message;
    } finally {
      setBusy(false);
    }
  };
  const assign = async (userId: number | null) => {
    const refused = await save(() => assignOrder(order!.id, userId));
    if (refused) setProblem(refused);
  };

  const back = <Link className="od-back" to="/admin/orders">Danh sách đơn hàng</Link>;
  if (!order) return <div className="od-admin">{back}{problem ? <p className="od-alert" role="alert">{problem}</p> : <p role="status">Đang tải đơn hàng…</p>}</div>;

  const isOpen = order.next.length > 0 || !!order.cancel_requested_at || order.awaiting_payment;
  return (
    <div className="od-admin">
      {back}
      <header className="od-head">
        <div>
          <h1>Đơn {order.code}</h1>
          <p>Đặt lúc {dateTime(order.created_at)}</p>
        </div>
        <StatusTag order={order} />
      </header>
      {message && <p className="od-ok" role="status">{message}</p>}
      {problem && <p className="od-alert" role="alert">{problem}</p>}
      {order.needs_refund && <p className="od-alert">Đơn đã hủy nhưng khách đã trả tiền. Admin cần hoàn tiền.</p>}
      {order.can_refund && (
        <div className="od-buttons od-actions">
          <button type="button" className="btn-primary" onClick={() => setAction(REFUND)}>{REFUND.title}</button>
        </div>
      )}
      {order.awaiting_payment && <p className="od-info">Khách chưa thanh toán xong, chưa thể xác nhận đơn.</p>}
      {order.awaits_transfer && (
        <div className="od-buttons od-actions">
          <button type="button" className="btn-primary" onClick={() => setAction(RECEIVED)}>{RECEIVED.title}</button>
        </div>
      )}
      {order.source !== "pos" && <StatusTrack status={order.status} />}
      {order.cancel_requested_at && (
        <section className="od-request">
          <h2>Khách yêu cầu hủy đơn</h2>
          <p>{order.cancel_reason}</p>
          <div className="od-buttons">
            <button type="button" className="btn-primary is-danger" onClick={() => setAction(APPROVE)}>Đồng ý hủy</button>
            <button type="button" className="btn-outline" onClick={() => setAction(REJECT)}>Từ chối</button>
          </div>
        </section>
      )}
      {order.next.length > 0 && (
        <div className="od-buttons od-actions">
          {order.next.map((status) => (
            <button key={status} type="button" className={status === "cancelled" ? "btn-outline" : "btn-primary"} onClick={() => setAction(MOVES[status])}>
              {MOVES[status].title}
            </button>
          ))}
          {order.can_claim && <button type="button" className="btn-outline" disabled={busy} onClick={() => assign(user!.id)}>Nhận đơn này</button>}
        </div>
      )}
      <div className="od-layout">
        <div>
          <OrderLines lines={order.items} />
          <section>
            <h2>Lịch sử thao tác</h2>
            <Timeline order={order} />
          </section>
        </div>
        <aside className="od-side">
          <OrderTotals order={order} />
          <section>
            <h2>Phụ trách</h2>
            {isAdmin && isOpen ? (
              <select
                className="input"
                aria-label="Nhân viên phụ trách"
                disabled={busy}
                value={order.assignee?.id ?? ""}
                onChange={(e) => assign(e.target.value ? Number(e.target.value) : null)}
              >
                <option value="">Chưa phân công</option>
                {order.assignee && !staff.some((s) => s.id === order.assignee!.id) && <option value={order.assignee.id}>{order.assignee.name}</option>}
                {staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            ) : (
              <p>{order.assignee?.name ?? "Chưa có ai nhận đơn này."}</p>
            )}
            {isAdmin && isOpen && order.assignee?.available === false && <p className="od-warn">Người này không còn xử lý đơn được. Hãy giao cho nhân viên khác.</p>}
          </section>
          <section>
            <h2>Khách hàng</h2>
            <p>
              <strong>{order.customer_name}</strong>
              {order.customer_phone && <><br /><a href={`tel:${order.customer_phone}`}>{order.customer_phone}</a></>}
              {order.customer_email && <><br />{order.customer_email}</>}
              <br />
              {addressText(order.shipping_address)}
            </p>
            {order.note && <p>Ghi chú của khách: {order.note}</p>}
          </section>
          <section>
            <h2>Thanh toán</h2>
            <p>{PAYMENT_METHOD[order.payment_method]}<br />{PAYMENT_STATUS[order.payment_status]}</p>
          </section>
          {order.shipment && (
            <section>
              <h2>Vận chuyển</h2>
              <p>
                {order.shipment.carrier}
                {order.shipment.tracking_code && <><br />Mã vận đơn {order.shipment.tracking_code}</>}
              </p>
            </section>
          )}
        </aside>
      </div>
      {action && (
        <ActionDialog
          key={action.id}
          title={action.title}
          fields={action.fields}
          confirm={action.confirm}
          danger={action.danger}
          onConfirm={(values) => save(() => action.run(order.id, values))}
          onClose={() => setAction(null)}
        >
          {action.hint}
        </ActionDialog>
      )}
    </div>
  );
}
