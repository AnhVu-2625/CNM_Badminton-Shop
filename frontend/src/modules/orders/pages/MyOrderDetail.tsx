import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { money } from "../../../shared/ui/format";
import { BankTransferGuide } from "../../cart-checkout/components/BankTransferGuide";
import { addToCart, toProblem } from "../../cart-checkout/services/cartApi";
import { ActionDialog } from "../components/ActionDialog";
import { OrderLines, OrderTotals, StatusTag, StatusTrack, Timeline } from "../components/OrderParts";
import { cancelMyOrder, fetchMyOrder, type CustomerOrder } from "../services/orderApi";
import { addressText, buyAgainProblem, dateTime, PAYMENT_METHOD, PAYMENT_STATUS } from "../services/orderLogic";

import { OrderTools } from "../../badminton-utilities/components/OrderTools";

/** The order next to the list. `onChanged` lets the list show the new status after a cancellation. */
export function MyOrderDetail({ id, onChanged }: { id: string; onChanged: () => void }) {
  const nav = useNavigate();
  const [order, setOrder] = useState<CustomerOrder | null>(null);
  const [problem, setProblem] = useState("");
  const [message, setMessage] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [buying, setBuying] = useState(false);
  const [inCart, setInCart] = useState(false);

  const load = useCallback(() => {
    setProblem("");
    return fetchMyOrder(id)
      .then(setOrder)
      .catch((e) => setProblem(toProblem(e).message));
  }, [id]);
  useEffect(() => {
    void load();
    window.addEventListener("focus", load); // The shop may have moved the order meanwhile.
    return () => window.removeEventListener("focus", load);
  }, [load]);

  if (!order)
    return (
      <div className="od-card">
        {problem ? (
          <div className="od-empty">
            <p>{problem}</p>
            <Link className="shop-button" to="/my-orders">
              Về danh sách đơn
            </Link>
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
      onChanged();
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
        if (line.variant_id) await addToCart(line.variant_id, line.quantity, line.stringing);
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
    <article className="od-card" aria-label={`Đơn ${order.code}`}>
      <header className="od-card-head">
        <div>
          <h2>
            {order.code} <StatusTag order={order} />
          </h2>
          <p>
            Đặt lúc {dateTime(order.created_at)} • {PAYMENT_METHOD[order.payment_method]}
          </p>
        </div>
        <p>
          Tổng đơn <strong>{money(Number(order.total))}</strong>
        </p>
      </header>
      <div className="od-card-body">
        {message && (
          <p className="od-ok" role="status">
            {message}
          </p>
        )}
        {problem && (
          <p className="od-alert" role="alert">
            {problem} {inCart && <Link to="/cart">Xem giỏ hàng</Link>}
          </p>
        )}
        {order.cancel === "requested" && (
          <p className="od-info">Shop đang xem yêu cầu hủy của bạn. Lý do: {order.cancel_reason}</p>
        )}
        {order.status === "cancelled" && order.payment_status === "paid" && (
          <p className="od-info">Đơn đã thanh toán. Shop sẽ hoàn tiền về phương thức bạn đã dùng.</p>
        )}
        {order.payment_status === "refunded" && (
          <p className="od-ok">Shop đã hoàn {money(Number(order.total))} cho bạn.</p>
        )}
        {order.bank_transfer && <BankTransferGuide info={order.bank_transfer} />}
        {order.payment_method === "stripe" && order.payment_status === "pending" && order.status === "pending" && <Link className="shop-button" to={`/payment/result?order_id=${order.id}`}>Thanh toán qua Stripe</Link>}
        <section className="od-progress">
          <header>
            <h3>Tiến trình đơn hàng</h3>
            {order.shipment && (
              <span>{[order.shipment.carrier, order.shipment.tracking_code].filter(Boolean).join(" • ")}</span>
            )}
          </header>
          <StatusTrack status={order.status} timeline={order.timeline} />
          <details open={order.status === "cancelled" || order.status === "returned"}>
            <summary>Lịch sử đơn</summary>
            <Timeline order={order} />
          </details>
        </section>
        <section>
          <h3>Sản phẩm trong đơn</h3>
          <OrderLines lines={order.items} linked />
          <OrderTools key={order.id} order={order} customer reload={() => { void load(); onChanged(); }} />
        </section>
        <div className="od-facts">
          <section>
            <h3>Người nhận</h3>
            <p>
              {order.customer_name} • {order.customer_phone}
            </p>
            <p>{addressText(order.shipping_address)}</p>
            {order.note && <p>Ghi chú: {order.note}</p>}
          </section>
          <section>
            <h3>Thanh toán</h3>
            <p>{PAYMENT_STATUS[order.payment_status]}</p>
            <OrderTotals order={order} />
          </section>
        </div>
        <div className="od-buttons">
          {(order.cancel === "now" || order.cancel === "request") && (
            <button type="button" className="btn-outline" onClick={() => setCancelling(true)}>
              {order.cancel === "now" ? "Hủy đơn" : "Yêu cầu hủy"}
            </button>
          )}
          {order.items.length > 0 && (
            <button type="button" className="btn-primary" disabled={buying} onClick={buyAgain}>
              {buying ? "Đang thêm…" : "Mua lại đơn này"}
            </button>
          )}
        </div>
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
    </article>
  );
}
