import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../../../shared/auth/AuthProvider";
import { toProblem } from "../../cart-checkout/services/cartApi";
import { ActionDialog } from "../components/ActionDialog";
import { OrderLines, StatusTag, StatusTrack, Timeline } from "../components/OrderParts";
import { OrderSide } from "../components/OrderSide";
import "../orders.css";
import {
  APPROVE,
  FAILED_DELIVERY,
  MOVES,
  RECEIVED,
  REFUND,
  REJECT,
  VOID_SALE,
  type OrderAction,
  type Saved,
} from "../services/orderActions";
import { assignOrder, fetchOrder, fetchStaff, type StaffOrder } from "../services/orderApi";
import { dateTime } from "../services/orderLogic";

/** What to do about an order that has waited too long. */
const LATE_ADVICE: Record<string, string> = {
  pending: "Hãy xác nhận đơn hoặc báo khách nếu không giao được.",
  confirmed: "Hãy đóng gói và giao cho đơn vị vận chuyển.",
  processing: "Hãy đóng gói và giao cho đơn vị vận chuyển.",
  shipping: "Hãy gọi khách và đơn vị vận chuyển. Nếu không giao được, Admin có thể hủy đơn.",
};

export function AdminOrderDetail() {
  const { id = "" } = useParams();
  const { user } = useAuth();
  const isAdmin = !!user?.roles.includes("ADMIN");
  const [order, setOrder] = useState<StaffOrder | null>(null);
  const [staff, setStaff] = useState<{ id: number; name: string }[]>([]);
  const [problem, setProblem] = useState("");
  const [message, setMessage] = useState("");
  const [action, setAction] = useState<OrderAction | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    fetchOrder(id)
      .then((next) => {
        setOrder(next);
        setProblem("");
      })
      .catch((e) => setProblem(toProblem(e).message));
  }, [id]);
  useEffect(load, [load]);
  useEffect(() => {
    if (isAdmin)
      fetchStaff()
        .then(setStaff)
        .catch(() => {});
  }, [isAdmin]);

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

  const back = (
    <Link className="od-back" to="/admin/orders">
      Danh sách đơn hàng
    </Link>
  );
  if (!order)
    return (
      <div className="od-admin">
        {back}
        {problem ? (
          <p className="od-alert" role="alert">
            {problem}
          </p>
        ) : (
          <p role="status">Đang tải đơn hàng…</p>
        )}
      </div>
    );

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
      {message && (
        <p className="od-ok" role="status">
          {message}
        </p>
      )}
      {problem && (
        <p className="od-alert" role="alert">
          {problem}
        </p>
      )}
      {order.late && (
        <p className="od-alert">
          {order.late}. {LATE_ADVICE[order.status]}
        </p>
      )}
      {order.needs_refund && <p className="od-alert">Đơn đã hủy nhưng khách đã trả tiền. Admin cần hoàn tiền.</p>}
      {order.can_refund && (
        <div className="od-buttons od-actions">
          <button type="button" className="btn-primary" onClick={() => setAction(REFUND)}>
            {REFUND.title}
          </button>
        </div>
      )}
      {order.can_void && (
        <div className="od-buttons od-actions">
          <button type="button" className="btn-outline" onClick={() => setAction(VOID_SALE)}>
            {VOID_SALE.title}
          </button>
        </div>
      )}
      {order.awaiting_payment && <p className="od-info">Khách chưa thanh toán xong, chưa thể xác nhận đơn.</p>}
      {order.awaits_transfer && (
        <div className="od-buttons od-actions">
          <button type="button" className="btn-primary" onClick={() => setAction(RECEIVED)}>
            {RECEIVED.title}
          </button>
        </div>
      )}
      {order.source !== "pos" && <StatusTrack status={order.status} />}
      {order.cancel_requested_at && (
        <section className="od-request">
          <h2>Khách yêu cầu hủy đơn</h2>
          <p>{order.cancel_reason}</p>
          <div className="od-buttons">
            <button type="button" className="btn-primary is-danger" onClick={() => setAction(APPROVE)}>
              Đồng ý hủy
            </button>
            <button type="button" className="btn-outline" onClick={() => setAction(REJECT)}>
              Từ chối
            </button>
          </div>
        </section>
      )}
      {order.next.length > 0 && (
        <div className="od-buttons od-actions">
          {order.next.map((status) => (
            <button
              key={status}
              type="button"
              className={status === "cancelled" ? "btn-outline" : "btn-primary"}
              onClick={() => setAction(MOVES[status])}
            >
              {MOVES[status].title}
            </button>
          ))}
          {order.can_report_failure && (
            <button type="button" className="btn-outline" onClick={() => setAction(FAILED_DELIVERY)}>
              {FAILED_DELIVERY.title}
              {order.failed_deliveries > 0 && ` (đã ${order.failed_deliveries} lần)`}
            </button>
          )}
          {order.can_claim && (
            <button type="button" className="btn-outline" disabled={busy} onClick={() => assign(user!.id)}>
              Nhận đơn này
            </button>
          )}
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
        <OrderSide order={order} staff={isAdmin && isOpen ? staff : null} busy={busy} onAssign={assign} />
      </div>
      {action && (
        <ActionDialog
          key={action.id}
          title={action.title}
          fields={action.fields}
          confirm={action.confirm}
          danger={action.danger}
          onConfirm={(values) => save(() => action.run(order.id, values, order))}
          onClose={() => setAction(null)}
        >
          {action.hint}
        </ActionDialog>
      )}
    </div>
  );
}
