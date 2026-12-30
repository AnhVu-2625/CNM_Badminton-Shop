import { ArrowLeft, Search } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link, Navigate, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useAuth } from "../../../shared/auth/AuthProvider";
import { money } from "../../../shared/ui/format";
import { toProblem } from "../../cart-checkout/services/cartApi";
import { Pager, StatusTag, Tabs } from "../components/OrderParts";
import "../orders.css";
import { fetchMyOrders, type CustomerPage } from "../services/orderApi";
import { dateTime, FILTERS, itemCount, STATUS_LABELS, toQuery } from "../services/orderLogic";
import { MyOrderDetail } from "./MyOrderDetail";

const TABS = [{ id: "", label: "Tất cả" }, ...FILTERS.map((id) => ({ id: id as string, label: STATUS_LABELS[id] }))];

export function MyOrders() {
  const { user } = useAuth();
  const here = useLocation();
  const nav = useNavigate();
  const { id } = useParams();
  const [params] = useSearchParams();
  const status = params.get("status") || "";
  const wanted = params.get("q") || "";
  const [search, setSearch] = useState(wanted);
  const page = Number(params.get("page")) || 1;
  const [result, setResult] = useState<CustomerPage | null>(null);
  const [problem, setProblem] = useState("");

  const load = useCallback(() => {
    let stale = false;
    setProblem("");
    fetchMyOrders({ status, page, q: wanted })
      .then((next) => !stale && setResult(next))
      .catch((e) => !stale && setProblem(toProblem(e).message));
    return () => {
      stale = true;
    };
  }, [status, page, wanted]);
  useEffect(() => (user ? load() : undefined), [load, user?.id]);
  useEffect(() => {
    // The shop may have moved an order while the tab was in the background.
    window.addEventListener("focus", load);
    return () => window.removeEventListener("focus", load);
  }, [load]);

  /** Another filter or page starts from its own first order. */
  const show = (filters: Record<string, string | number>) => nav({ pathname: "/my-orders", search: toQuery(filters) });
  const typed = search.trim();
  useEffect(() => {
    if (typed === wanted) return;
    // Every page is searched by the server, once the customer stops typing.
    const timer = setTimeout(() => nav({ pathname: "/my-orders", search: toQuery({ status, q: typed }) }, { replace: true }), 300);
    return () => clearTimeout(timer);
  }, [typed, wanted, status, nav]);
  const orders = result?.data ?? [];
  const countOf = (tab: string) =>
    tab ? result?.counts[tab] : Object.values(result?.counts ?? {}).reduce((sum, amount) => sum + amount, 0);
  const selected = id ?? (orders[0] ? String(orders[0].id) : null);

  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(here.pathname + here.search)}`} replace />;
  return (
    <div className={id ? "od-page od-mine has-choice" : "od-page od-mine"}>
      <header className="od-mine-head">
        <div>
          <h1>Đơn hàng của tôi</h1>
          <p>Chọn một đơn để theo dõi tiến trình và chi tiết.</p>
        </div>
        <label className="od-search">
          <Search size={17} />
          <input
            type="search"
            aria-label="Tìm đơn hàng"
            maxLength={100}
            placeholder="Tìm mã đơn hoặc tên sản phẩm"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
      </header>
      <Tabs
        tabs={TABS.map((tab) => ({ ...tab, count: countOf(tab.id) }))}
        value={status}
        onChange={(next) => show({ status: next, q: wanted })}
      />
      {problem && (
        <p className="od-alert" role="alert">
          {problem}{" "}
          <button type="button" onClick={load}>
            Tải lại
          </button>
        </p>
      )}
      {!result && !problem && <div className="shop-skeleton" role="status" aria-label="Đang tải" />}
      {result && !result.data.length && (
        <div className="od-empty">
          <p>{wanted ? `Không tìm thấy đơn nào khớp “${wanted}”.` : status ? `Không có đơn nào ở trạng thái ${STATUS_LABELS[status]}.` : "Bạn chưa đặt đơn nào."}</p>
          {!status && !wanted && (
            <Link className="shop-button" to="/products">
              Xem sản phẩm
            </Link>
          )}
        </div>
      )}
      <div className="od-split">
        <div className="od-split-list">
          <ul className="od-list">
            {orders.map((order) => (
              <li key={order.id}>
                <Link
                  to={{ pathname: `/my-orders/${order.id}`, search: here.search }}
                  aria-current={String(order.id) === selected ? "true" : undefined}
                >
                  <span className="od-row">
                    <span className="od-code">{order.code}</span>
                    <StatusTag order={order} />
                  </span>
                  <strong>
                    {order.items[0]?.product_name ?? `Đơn ${order.code}`}
                    {order.items.length > 1 && ` và ${order.items.length - 1} sản phẩm khác`}
                  </strong>
                  {order.cancel === "requested" && <small>Đang chờ shop duyệt hủy</small>}
                  <span className="od-row od-row-end">
                    <small>
                      {dateTime(order.created_at)} • {itemCount(order.items)} sản phẩm
                    </small>
                    <b className="od-num">{money(Number(order.total))}</b>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {result && (
            <Pager page={result.current_page} last={result.last_page} onPage={(next) => show({ status, q: wanted, page: next })} />
          )}
        </div>
        {selected && (
          <div className="od-split-detail">
            <Link className="od-back" to={{ pathname: "/my-orders", search: here.search }}>
              <ArrowLeft size={16} /> Danh sách đơn
            </Link>
            <MyOrderDetail key={selected} id={selected} onChanged={load} />
          </div>
        )}
      </div>
    </div>
  );
}
