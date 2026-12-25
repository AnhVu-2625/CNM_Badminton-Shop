import { useCallback, useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../../../shared/auth/AuthProvider";
import { money } from "../../../shared/ui/format";
import { BankTransferGuide } from "../../cart-checkout/components/BankTransferGuide";
import { addToCart, toProblem } from "../../cart-checkout/services/cartApi";
import { ActionDialog } from "../components/ActionDialog";
import { OrderLines, OrderTotals, StatusTag, StatusTrack, Timeline } from "../components/OrderParts";
import "../orders.css";
import { cancelMyOrder, fetchMyOrder, type CustomerOrder } from "../services/orderApi";
import { addressText, buyAgainProblem, dateTime, PAYMENT_METHOD, PAYMENT_STATUS } from "../services/orderLogic";

export function MyOrderDetail() {
  const { id = "" } = useParams();
  const { user } = useAuth();
  const nav = useNavigate();
  const [order, setOrder] = useState<CustomerOrder | null>(null);
  const [problem, setProblem] = useState("");
  const [message, setMessage] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [buying, setBuying] = useState(false);
  const [inCart, setInCart] = useState(false);

  const load = useCallback(() => {
    setProblem("");
    return fetchMyOrder(id).then(setOrder).catch((e) => setProblem(toProblem(e).message));
  }, [id]);
  useEffect(() => {
    if (!user) return;
    void load();
    window.addEventListener("focus", load); // The shop may have moved the order meanwhile.
    return () => window.removeEventListener("focus", load);
  }, [load, user?.id]);

  if (!user) return <Navigate to={`/login?next=/my-orders/${id}`} replace />;
  if (!order)
    return (
      <div className="od-page">
        {problem ? (
          <div className="od-empty">
            <p>{problem}</p>
            <Link className="shop-button" to="/my-orders">Về danh sách đơn</Link>
          </div>
        ) : (
          <div className="shop-skeleton" role="status" aria-label="Đang tải" />
        )}
      </div>
    );

  const cancel = async ({ reason = "" }: Record<string, string>) => {
    try {
      const saved = await cancelMyOrder(order.id, reason.trim());
      setOrder(saved.data);
      setMessage(saved.message);
    } catch (e) {
      const failure = toProblem(e);
      if (failure.status === 409 || failure.status === 422) void load(); // The shop may have moved the order meanwhile.
      return failure.message;
    }
  };

  const buyAgain = async () => {
    setBuying(true);
    setMessage("");
    setProblem("");
    setInCart(false);
    const failed: { name: string; reason: string }[] = [];
    for (const line of order.items) {
      try {
        if (line.variant_id) await addToCart(line.variant_id, line.quantity);
        else failed.push({ name: line.product_name, reason: "Sản phẩm đã ngừng bán." });
      } catch (e) {
        failed.push({ name: line.product_name, reason: toProblem(e).message });
      }
    }
    setBuying(false);
    const refused = buyAgainProblem(failed, order.items.length);
    if (!refused) return nav("/cart");
    setProblem(refused);
    setInCart(failed.length < order.items.length);
    window.scrollTo(0, 0);
  };

  return (
    <div className="od-page">
      <Link className="od-back" to="/my-orders">Đơn hàng của tôi</Link>
      <header className="od-head">
        <div>
          <h1>Đơn {order.code}</h1>
          <p>Đặt lúc {dateTime(order.created_at)}</p>
        </div>
        <StatusTag order={order} />
      </header>
      {message && <p className="od-ok" role="status">{message}</p>}
      {problem && <p className="od-alert" role="alert">{problem} {inCart && <Link to="/cart">Xem giỏ hàng</Link>}</p>}
      {order.cancel === "requested" && (
        <p className="od-info">Shop đang xem yêu cầu hủy của bạn. Lý do: {order.cancel_reason}</p>
      )}
      {order.status === "cancelled" && order.payment_status === "paid" && (
        <p className="od-info">Đơn đã thanh toán. Shop sẽ hoàn tiền về phương thức bạn đã dùng.</p>
      )}
      {order.payment_status === "refunded" && <p className="od-ok">Shop đã hoàn {money(Number(order.total))} cho bạn.</p>}
      {order.bank_transfer && <BankTransferGuide info={order.bank_transfer} />}
      <StatusTrack status={order.status} />
      <div className="od-layout">
        <div>
          <OrderLines lines={order.items} linked />
          <section>
            <h2>Lịch sử đơn</h2>
            <Timeline order={order} />
          </section>
        </div>
        <aside className="od-side">
          <OrderTotals order={order} />
          <section>
            <h2>Giao đến</h2>
            <p>
              <strong>{order.customer_name}</strong>, {order.customer_phone}
              <br />
              {addressText(order.shipping_address)}
            </p>
            {order.shipment && (
              <p>
                {order.shipment.carrier}
                {order.shipment.tracking_code && <>, mã vận đơn <strong>{order.shipment.tracking_code}</strong></>}
              </p>
            )}
            {order.note && <p>Ghi chú: {order.note}</p>}
          </section>
          <section>
            <h2>Thanh toán</h2>
            <p>
              {PAYMENT_METHOD[order.payment_method]}
              <br />
              {PAYMENT_STATUS[order.payment_status]}
            </p>
          </section>
          <div className="od-buttons">
            {order.items.length > 0 && (
              <button type="button" className="btn-primary" disabled={buying} onClick={buyAgain}>
                {buying ? "Đang thêm…" : "Mua lại"}
              </button>
            )}
            {(order.cancel === "now" || order.cancel === "request") && (
              <button type="button" className="btn-outline" onClick={() => setCancelling(true)}>
                {order.cancel === "now" ? "Hủy đơn" : "Yêu cầu hủy"}
              </button>
            )}
          </div>
        </aside>
      </div>
      {cancelling && (
        <ActionDialog
          title={order.cancel === "request" ? "Yêu cầu hủy đơn" : "Hủy đơn"}
          fields={[{ name: "reason", label: "Lý do hủy", required: order.cancel === "request", multiline: true }]}
          confirm={order.cancel === "request" ? "Gửi yêu cầu" : "Hủy đơn"}
          danger
          onConfirm={cancel}
          onClose={() => setCancelling(false)}
        >
          {order.cancel === "request"
            ? "Shop đã xử lý đơn này nên cần duyệt trước khi hủy."
            : "Đơn sẽ được hủy ngay và không khôi phục được."}
        </ActionDialog>
      )}
    </div>
  );
}
