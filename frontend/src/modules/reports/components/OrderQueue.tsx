import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { money } from "../../../shared/ui/format";
import { toProblem } from "../../cart-checkout/services/cartApi";
import { fetchOrders, moveOrder, type StaffOrder, type StaffPage } from "../../orders/services/orderApi";
import { deliveryText, queueLink, statusLabel } from "../../orders/services/orderLogic";
import { itemsText, PAYMENT_SHORT } from "../services/reportLogic";

type Tab = { id: string; label: string; filter: { queue?: string; status?: string }; empty: string };
const TABS: Tab[] = [
  { id: "open", label: "Tất cả", filter: { queue: "open" }, empty: "Đã xử lý hết đơn." },
  { id: "to_confirm", label: "Chờ duyệt", filter: { queue: "to_confirm" }, empty: "Không có đơn nào chờ duyệt." },
  { id: "confirmed", label: "Chờ gửi", filter: { status: "confirmed" }, empty: "Không có đơn nào chờ gửi hàng." },
];

/** Orders someone has to work on, with one-click approval. `version` changes when the dashboard was refreshed. */
export function OrderQueue({ version, onChanged }: { version: number; onChanged: () => void }) {
  const [tab, setTab] = useState(TABS[0]);
  const [page, setPage] = useState<StaffPage | null>(null);
  const [notice, setNotice] = useState<{ text: string; failed?: boolean } | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const latest = useRef(0);

  const load = useCallback(() => {
    const ticket = ++latest.current;
    fetchOrders({ ...tab.filter, per_page: 5 })
      .then((next) => {
        if (ticket === latest.current) setPage(next);
      })
      .catch((e) => {
        if (ticket === latest.current) setNotice({ text: toProblem(e).message, failed: true });
      });
  }, [tab]);
  useEffect(load, [load, version]);

  const approve = async (order: StaffOrder) => {
    setBusy(order.id);
    try {
      setNotice({ text: (await moveOrder(order.id, { status: "confirmed" })).message });
    } catch (e) {
      setNotice({ text: `${order.code}: ${toProblem(e).message}`, failed: true });
    }
    setBusy(null);
    onChanged(); // Also after a refusal: someone else may have changed the order.
  };

  return (
    <section className="rp-card rp-queue">
      <header>
        <div>
          <h2>Đơn hàng mới cần xử lý</h2>
          <p>Duyệt nhanh để chuyển sang đóng gói.</p>
        </div>
        <div className="rp-tabs" role="group" aria-label="Lọc đơn hàng">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={item.id === tab.id}
              onClick={() => {
                setTab(item);
                setPage(null);
                setNotice(null);
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>
      {notice && (
        <p className={notice.failed ? "rp-alert" : "rp-ok"} role={notice.failed ? "alert" : "status"}>
          {notice.text}
        </p>
      )}
      {!page && !notice?.failed && (
        <p className="rp-empty" role="status">
          Đang tải đơn hàng…
        </p>
      )}
      {page && !page.data.length && <p className="rp-empty">{tab.empty}</p>}
      {page && page.data.length > 0 && (
        <ul>
          {page.data.map((order) => (
            <li key={order.id}>
              <div>
                <p>
                  <code>{order.code}</code>
                  <OrderBadge order={order} />
                </p>
                <strong>
                  {order.customer_name} • {itemsText(order.items)}
                </strong>
                <small>{[deliveryText(order.shipping_address), paymentText(order)].filter(Boolean).join(" • ")}</small>
              </div>
              <span>{money(Number(order.total))}</span>
              {order.next.includes("confirmed") && (
                <button
                  type="button"
                  className="rp-approve"
                  disabled={busy !== null}
                  aria-label={`Duyệt đơn ${order.code}`}
                  onClick={() => approve(order)}
                >
                  {busy === order.id ? "Đang duyệt…" : "Duyệt đơn"}
                </button>
              )}
              <Link className="rp-ghost" to={`/admin/orders/${order.id}`} aria-label={`Chi tiết đơn ${order.code}`}>
                Chi tiết
              </Link>
            </li>
          ))}
        </ul>
      )}
      {page && page.total > page.data.length && (
        <Link
          className="rp-more"
          to={tab.filter.queue ? queueLink(tab.filter.queue) : `/admin/orders?status=${tab.filter.status}`}
        >
          Xem tất cả {page.total} đơn
        </Link>
      )}
    </section>
  );
}

function paymentText(order: StaffOrder) {
  const method = PAYMENT_SHORT[order.payment_method];
  return order.payment_status === "paid" ? `Đã thanh toán (${method})` : method;
}

function OrderBadge({ order }: { order: StaffOrder }) {
  if (order.cancel_requested_at) return <mark className="is-red">Khách yêu cầu hủy</mark>;
  return <mark className={order.status === "pending" ? "is-amber" : "is-sky"}>{statusLabel(order)}</mark>;
}
