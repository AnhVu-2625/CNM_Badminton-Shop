import { ChevronRight, Search, SlidersHorizontal } from "lucide-react";
import { useEffect, useState } from "react";
import { useLocation, useParams } from "react-router-dom";
import "../styles/management.css";
import type {
  DemoOrder,
  ManagementState,
} from "../demo/index";
import { managementKey, readManagement } from "../demo/index";
import type { User } from "../../types/index";
import { workspaceModules } from "./registry";
import { Badge, money, nextId } from "./ui";

export type WorkspaceProps = {
  workspaceRole: "admin" | "employee";
  currentUser: User;
  logout: () => void;
};
export function useManagementBase({
  workspaceRole,
  currentUser,
  logout,
}: WorkspaceProps) {
  const { "*": sectionPath = "" } = useParams(),
    role = workspaceRole,
    section = sectionPath || "dashboard";
  const admin = role === "admin",
    base = "/" + role,
    actor = currentUser.name;
  const location = useLocation(),
    [state, setState] = useState<ManagementState>(readManagement),
    [menu, setMenu] = useState(false),
    [search, setSearch] = useState(""),
    [notice, setNotice] = useState(""),
    [filter, setFilter] = useState("all");
  const [modal, setModal] = useState<
      "product" | "request" | "stock" | "review" | "order" | "reset" | null
    >(null),
    [selected, setSelected] = useState<number | null>(null),
    [reason, setReason] = useState("");
  const [form, setForm] = useState({
    name: "",
    sku: "",
    price: "0",
    stock: "0",
    type: "create",
    reason: "",
  });
  const [stockChange, setStockChange] = useState("1"),
    [stockReason, setStockReason] = useState("");
  const [period, setPeriod] = useState("all");
  const close = () => setModal(null);
  useEffect(() => {
    setMenu(false);
    setSearch("");
    setFilter("all");
    setNotice("");
    setModal(null);
    window.scrollTo(0, 0);
    setState(readManagement());
  }, [location.pathname]);
  const nav = workspaceModules
    .filter((m) => !m.adminOnly || admin)
    .map((m) => ({ key: m.key, title: m.title(admin), icon: m.icon }));
  function update(fn: (draft: ManagementState) => void, text: string) {
    const draft = structuredClone(readManagement());
    fn(draft);
    draft.logs.unshift({
      id: nextId(draft.logs),
      actor,
      text,
      date: new Date().toISOString(),
    });
    localStorage.setItem(managementKey, JSON.stringify(draft));
    setState(draft);
    setNotice(text + " (đã lưu trong bản demo).");
  }
  const activeNav = nav.find((n) => n.key === section),
    pendingRequests = state.requests.filter((r) => r.status === "pending"),
    orders = state.orders.filter((o) => admin || o.employeeId === 2),
    working = orders.filter((o) => ["pending", "confirmed"].includes(o.status)),
    lowStock = state.products.filter((p) => p.stock <= 5 && p.active);
  const revenue = state.orders
    .filter((o) => o.paid && o.status === "completed")
    .reduce((sum, o) => sum + o.total, 0);
  const matches = (s: string) =>
    s.toLocaleLowerCase("vi").includes(search.toLocaleLowerCase("vi"));
  const filteredProducts = state.products.filter(
    (p) =>
      matches(p.name + p.sku) &&
      (filter === "all" || (filter === "active" ? p.active : !p.active)),
  );
  const filteredOrders = orders.filter(
    (o) =>
      matches(o.code + o.customer + o.phone) &&
      (filter === "all" || o.status === filter),
  );
  const filteredRequests = state.requests.filter(
    (r) =>
      (admin || r.author === actor) &&
      matches(r.name) &&
      (filter === "all" || r.status === filter),
  );
  const selectedProduct = state.products.find((p) => p.id === selected),
    selectedRequest = state.requests.find((r) => r.id === selected),
    selectedOrder = orders.find((o) => o.id === selected);

  function searchBox(placeholder: string, options?: [string, string][]) {
    return (
      <div className="mg-toolbar">
        <label className="mg-search">
          <Search size={17} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={placeholder}
            aria-label={placeholder}
          />
        </label>
        {options && (
          <label className="mg-filter">
            <SlidersHorizontal size={15} />
            <select
              aria-label="Lọc trạng thái"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="all">Tất cả trạng thái</option>
              {options.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
    );
  }
  function orderTable(list: DemoOrder[], compact = false) {
    return (
      <div className="mg-table-scroll">
        <table className="mg-table">
          <thead>
            <tr>
              <th>Mã đơn hàng</th>
              <th>Khách hàng</th>
              {!compact && <th>Thanh toán</th>}
              <th>Tổng tiền</th>
              <th>Trạng thái</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {list.map((o) => (
              <tr key={o.id}>
                <td>
                  <strong>{o.code}</strong>
                  <small>
                    {o.date.split("-").reverse().join("/")}
                    {o.stringing ? " · Có căng cước" : ""}
                  </small>
                </td>
                <td>
                  {o.customer}
                  {!compact && <small>{o.phone}</small>}
                </td>
                {!compact && (
                  <td>
                    {o.method}
                    <small>
                      {o.paid ? "Đã thanh toán" : "Chưa thanh toán"}
                    </small>
                  </td>
                )}
                <td>
                  <strong>{money(o.total)}</strong>
                </td>
                <td>
                  <Badge status={o.status} />
                </td>
                <td>
                  <button
                    className="mg-text-button"
                    onClick={() => {
                      setSelected(o.id);
                      setModal("order");
                    }}
                  >
                    Chi tiết <ChevronRight size={14} />
                  </button>
                </td>
              </tr>
            ))}
            {!list.length && (
              <tr>
                <td colSpan={6} className="mg-empty">
                  Không có đơn hàng phù hợp.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    );
  }

  return {
    sectionPath,
    role,
    section,
    admin,
    base,
    actor,
    location,
    state,
    setState,
    menu,
    setMenu,
    search,
    setSearch,
    notice,
    setNotice,
    filter,
    setFilter,
    modal,
    setModal,
    selected,
    setSelected,
    reason,
    setReason,
    form,
    setForm,
    stockChange,
    setStockChange,
    stockReason,
    setStockReason,
    period,
    setPeriod,
    close,
    nav,
    update,
    activeNav,
    pendingRequests,
    orders,
    working,
    lowStock,
    revenue,
    matches,
    filteredProducts,
    filteredOrders,
    filteredRequests,
    selectedProduct,
    selectedRequest,
    selectedOrder,
    searchBox,
    orderTable,
    workspaceRole,
    currentUser,
    logout,
  };
}
export type ManagementBase = ReturnType<typeof useManagementBase>;
