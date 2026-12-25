import { useCallback, useEffect, useState } from "react";
import { Link, Navigate, useLocation, useSearchParams } from "react-router-dom";
import { useAuth } from "../../../shared/auth/AuthProvider";
import { money } from "../../../shared/ui/format";
import { toProblem } from "../../cart-checkout/services/cartApi";
import { LineThumb, Pager, StatusTag, Tabs } from "../components/OrderParts";
import "../orders.css";
import { fetchMyOrders, type CustomerOrder, type Page } from "../services/orderApi";
import { dateTime, FILTERS, STATUS_LABELS, toQuery } from "../services/orderLogic";

const TABS = [{ id: "", label: "Tất cả" }, ...FILTERS.map((id) => ({ id: id as string, label: STATUS_LABELS[id] }))];

export function MyOrders() {
  const { user } = useAuth();
  const here = useLocation();
  const [params, setParams] = useSearchParams();
  const status = params.get("status") || "";
  const page = Number(params.get("page")) || 1;
  const [result, setResult] = useState<Page<CustomerOrder> | null>(null);
  const [problem, setProblem] = useState("");

  const load = useCallback(() => {
    let stale = false;
    setProblem("");
    fetchMyOrders({ status, page })
      .then((next) => !stale && setResult(next))
      .catch((e) => !stale && setProblem(toProblem(e).message));
    return () => { stale = true; };
  }, [status, page]);
  useEffect(() => (user ? load() : undefined), [load, user?.id]);
  useEffect(() => {
    // The shop may have moved an order while the tab was in the background.
    window.addEventListener("focus", load);
    return () => window.removeEventListener("focus", load);
  }, [load]);

  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(here.pathname + here.search)}`} replace />;
  return (
    <div className="od-page">
      <h1>Đơn hàng của tôi</h1>
      <Tabs tabs={TABS} value={status} onChange={(id) => setParams(toQuery({ status: id }))} />
      {problem && (
        <p className="od-alert" role="alert">
          {problem} <button type="button" onClick={load}>Tải lại</button>
        </p>
      )}
      {!result && !problem && <div className="shop-skeleton" role="status" aria-label="Đang tải" />}
      {result && !result.data.length && (
        <div className="od-empty">
          <p>{status ? `Không có đơn nào ở trạng thái ${STATUS_LABELS[status]}.` : "Bạn chưa đặt đơn nào."}</p>
          {!status && <Link className="shop-button" to="/products">Xem sản phẩm</Link>}
        </div>
      )}
      <ul className="od-list">
        {result?.data.map((order) => (
          <li key={order.id}>
            <Link to={`/my-orders/${order.id}`}>
              <div className="od-thumbs">{order.items.slice(0, 3).map((line) => <LineThumb key={line.id} line={line} />)}</div>
              <div className="od-list-main">
                <strong>
                  {order.items[0]?.product_name ?? `Đơn ${order.code}`}
                  {order.items.length > 1 && ` và ${order.items.length - 1} sản phẩm khác`}
                </strong>
                <small>{order.code}, đặt lúc {dateTime(order.created_at)}</small>
              </div>
              <div className="od-list-side">
                <strong className="od-num">{money(Number(order.total))}</strong>
                <StatusTag order={order} />
                {order.cancel === "requested" && <small>Đang chờ shop duyệt hủy</small>}
              </div>
            </Link>
          </li>
        ))}
      </ul>
      {result && <Pager page={result.current_page} last={result.last_page} onPage={(next) => setParams(toQuery({ status, page: next }))} />}
    </div>
  );
}
