import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "../../../shared/auth/AuthProvider";
import { money } from "../../../shared/ui/format";
import { toProblem } from "../../cart-checkout/services/cartApi";
import { Pager, StatusTag, Tabs } from "../components/OrderParts";
import "../orders.css";
import { fetchOrders, type StaffPage } from "../services/orderApi";
import { dateTime, FILTERS, PAYMENT_STATUS, QUEUE_LABELS, STATUS_LABELS, toQuery } from "../services/orderLogic";

/** Lists that need someone to act on them stand out. */
const URGENT = ["cancel_requests", "needs_refund"];

export function AdminOrders() {
  const { user } = useAuth();
  const isAdmin = !!user?.roles.includes("ADMIN");
  const [params, setParams] = useSearchParams();
  const query = params.toString();
  const tab = params.get("queue") || params.get("status") || "";
  const [search, setSearch] = useState(params.get("q") || "");
  const [result, setResult] = useState<StaffPage | null>(null);
  const [problem, setProblem] = useState("");
  const latest = useRef(0);

  const load = useCallback(() => {
    const ticket = ++latest.current;
    fetchOrders(Object.fromEntries(new URLSearchParams(query)))
      .then((next) => { if (ticket === latest.current) { setResult(next); setProblem(""); } })
      .catch((e) => { if (ticket === latest.current) setProblem(toProblem(e).message); });
  }, [query]);
  useEffect(load, [load]);
  useEffect(() => {
    // Orders arrive while the tab is in the background: refresh when the employee comes back.
    window.addEventListener("focus", load);
    return () => window.removeEventListener("focus", load);
  }, [load]);

  /** Changing any filter goes back to page 1. */
  const filter = useCallback((change: Record<string, string>) => {
    setParams((now) => toQuery({ ...Object.fromEntries(now), page: "", ...change }), { replace: true });
  }, [setParams]);
  useEffect(() => {
    if (search.trim() === (new URLSearchParams(query).get("q") || "")) return;
    const timer = setTimeout(() => filter({ q: search.trim() }), 350);
    return () => clearTimeout(timer);
  }, [search, query, filter]);

  const counts = result?.counts || {};
  const tabs = [
    { id: "", label: "Tất cả" },
    ...FILTERS.map((id) => ({ id: id as string, label: STATUS_LABELS[id], count: counts[id] })),
    ...Object.entries(QUEUE_LABELS)
      .filter(([id]) => !isAdmin || !["mine", "my_work"].includes(id))
      .map(([id, label]) => ({ id, label, count: counts[id], urgent: URGENT.includes(id) })),
  ];

  return (
    <div className="od-admin">
      <h1>Đơn hàng</h1>
      <Tabs
        tabs={tabs}
        value={tab}
        onChange={(id) => filter(id in QUEUE_LABELS ? { queue: id, status: "" } : { status: id, queue: "" })}
      />
      <div className="od-filters">
        <div>
          <label className="label" htmlFor="orders-q">Tìm đơn</label>
          <input id="orders-q" type="search" className="input" placeholder="Mã đơn, tên khách, số điện thoại" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="orders-payment">Thanh toán</label>
          <select id="orders-payment" className="input" value={params.get("payment_status") || ""} onChange={(e) => filter({ payment_status: e.target.value })}>
            <option value="">Tất cả</option>
            {Object.entries(PAYMENT_STATUS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="orders-from">Từ ngày</label>
          <input id="orders-from" type="date" className="input" max={params.get("to") || undefined} value={params.get("from") || ""} onChange={(e) => filter({ from: e.target.value })} />
        </div>
        <div>
          <label className="label" htmlFor="orders-to">Đến ngày</label>
          <input id="orders-to" type="date" className="input" min={params.get("from") || undefined} value={params.get("to") || ""} onChange={(e) => filter({ to: e.target.value })} />
        </div>
        {query && <button type="button" className="btn-outline" onClick={() => { setSearch(""); setParams("", { replace: true }); }}>Xóa lọc</button>}
      </div>
      {problem && (
        <p className="od-alert" role="alert">{problem} <button type="button" onClick={load}>Tải lại</button></p>
      )}
      {!result && !problem && <p role="status">Đang tải đơn hàng…</p>}
      {result && !problem && (
        <>
          <div className="od-table" tabIndex={0} role="region" aria-label="Danh sách đơn hàng, cuộn ngang được">
            <table>
              <thead>
                <tr><th>Đơn</th><th>Khách</th><th className="od-num">Tổng</th><th>Thanh toán</th><th>Trạng thái</th><th>Phụ trách</th></tr>
              </thead>
              <tbody>
                {result.data.map((order) => (
                  <tr key={order.id}>
                    <td>
                      <Link to={`/admin/orders/${order.id}`}>{order.code}</Link>
                      <small>{dateTime(order.created_at)}</small>
                    </td>
                    <td>{order.customer_name}<small>{order.customer_phone}</small></td>
                    <td className="od-num"><strong>{money(Number(order.total))}</strong><small>{order.items.reduce((sum, line) => sum + line.quantity, 0)} sản phẩm</small></td>
                    <td>{PAYMENT_STATUS[order.payment_status]}{order.needs_refund && <small className="od-warn">Cần hoàn tiền</small>}</td>
                    <td><StatusTag order={order} />{order.cancel_requested_at && <small className="od-warn">Khách yêu cầu hủy</small>}</td>
                    <td>{order.assignee?.name ?? <small>Chưa có</small>}{isAdmin && order.assignee?.available === false && order.next.length > 0 && <small className="od-warn">Không còn xử lý đơn</small>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!result.data.length && <p className="od-empty">{query ? "Không có đơn nào khớp bộ lọc." : "Chưa có đơn hàng nào."}</p>}
          </div>
          <Pager page={result.current_page} last={result.last_page} onPage={(page) => filter({ page: String(page) })} />
        </>
      )}
    </div>
  );
}
