import { Menu, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { api } from "../../services/api";
import approvalsIcon from "../admin/icons/approvals.svg";
import logoIcon from "../admin/icons/logo.svg";
import ordersIcon from "../admin/icons/orders.svg";
import overviewIcon from "../admin/icons/overview.svg";
import productsIcon from "../admin/icons/products.svg";
import reportsIcon from "../admin/icons/reports.svg";
import stockIcon from "../admin/icons/stock.svg";
import storefrontIcon from "../admin/icons/storefront.svg";
import { useAuth } from "../auth/AuthProvider";
import "../styles/admin.css";

const ITEMS = [
  { to: "/admin/reviews", label: "Đánh giá", icon: approvalsIcon, adminOnly: true },
  { to: "/employee/customers", label: "Khách hàng", icon: overviewIcon, employeeOnly: true },
  { to: "/admin/payments", label: "Thanh toán", icon: ordersIcon },
  { to: "/admin/promotions", label: "Khuyến mãi", icon: productsIcon },
  { to: "/admin/users", label: "Tài khoản", icon: overviewIcon, adminOnly: true },
  { to: "/admin/emails", label: "Email", icon: overviewIcon, adminOnly: true },
  { to: "/admin/utilities", label: "Tiện ích cầu lông", icon: productsIcon, adminOnly: true },
  { to: "/admin", label: "Tổng quan", icon: overviewIcon },
  { to: "/admin/orders", label: "Đơn hàng", icon: ordersIcon },
  { to: "/admin/products", label: "Sản phẩm", icon: productsIcon },
  { to: "/admin/approvals", label: "Duyệt sản phẩm", icon: approvalsIcon },
  { to: "/admin/inventory", label: "Tồn kho", icon: stockIcon },
  { to: "/admin/reports", label: "Thống kê", icon: reportsIcon, adminOnly: true },
];

/** Work waiting for the user. An employee without a permission simply gets no badge. */
function useWaiting(path: string) {
  const [waiting, setWaiting] = useState<Record<string, number>>({});
  useEffect(() => {
    let current = true;
    const read = (item: string, url: string, name: string) =>
      api.get<{ summary?: Record<string, number> }>(`${url}?per_page=1`)
        .then(({ data }) => { if (current) setWaiting((now) => ({ ...now, [item]: data.summary?.[name] ?? 0 })); })
        .catch(() => undefined);
    void read("/admin/orders", "/admin/orders", "to_confirm");
    void read("/admin/approvals", "/admin/product-approvals", "pending");
    return () => { current = false; };
  }, [path]);
  return waiting;
}

export function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const sidebar = useRef<HTMLElement>(null);
  const waiting = useWaiting(pathname);
  const isAdmin = !!user?.roles.includes("ADMIN");
  const items = ITEMS.filter((item) => (isAdmin || !item.adminOnly) && (!item.employeeOnly || !isAdmin));

  useEffect(() => {
    const media = window.matchMedia("(max-width: 1000px)");
    const resize = () => { if (!media.matches) setOpen(false); };
    media.addEventListener("change", resize);
    return () => media.removeEventListener("change", resize);
  }, []);
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const button = menuButton.current;
    const focusFrame = requestAnimationFrame(() => sidebar.current?.querySelector<HTMLButtonElement>("button")?.focus());
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", escape);
    return () => {
      cancelAnimationFrame(focusFrame);
      document.removeEventListener("keydown", escape);
      document.body.style.overflow = previousOverflow;
      button?.focus();
    };
  }, [open]);

  /** The open drawer covers the page, so Tab stays inside it. */
  const keepFocus = (event: React.KeyboardEvent) => {
    if (event.key !== "Tab" || !open) return;
    const stops = sidebar.current?.querySelectorAll<HTMLElement>("a[href], button:not([disabled])");
    if (!stops?.length) return;
    const first = stops[0], last = stops[stops.length - 1];
    if (event.shiftKey ? document.activeElement === first : document.activeElement === last) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    }
  };
  const here = (to: string) => (to === "/admin" ? pathname === to : pathname.startsWith(to));

  return (
    <div className="app-admin">
      {open && <button type="button" className="admin-backdrop" aria-label="Đóng menu quản trị" onClick={() => setOpen(false)} />}
      <aside id="admin-navigation" ref={sidebar} className={`app-admin-sidebar${open ? " is-open" : ""}`} onKeyDown={keepFocus}>
        <div className="admin-brand">
          <span className="admin-logo"><img src={logoIcon} alt="" /></span>
          <strong>Badminton<b>Shop</b></strong>
          <span className="admin-badge">ADMIN</span>
          <button type="button" aria-label="Đóng menu quản trị" onClick={() => setOpen(false)}><X size={18} /></button>
        </div>
        <nav aria-label="Quản trị">
          {items.map((item) => (
            <Link key={item.to} to={item.to} aria-current={here(item.to) ? "page" : undefined}>
              <img src={item.icon} alt="" />
              {item.label}
              {waiting[item.to] > 0 && <span aria-label={`${waiting[item.to]} đang chờ`}>{waiting[item.to]}</span>}
            </Link>
          ))}
        </nav>
        <div className="admin-account">
          <p><strong>{user?.name}</strong><span>{isAdmin ? "Quản trị viên" : "Nhân viên"}</span></p>
          <Link to="/"><img src={storefrontIcon} alt="" />Xem trang cửa hàng</Link>
          <button type="button" onClick={logout}>Đăng xuất</button>
        </div>
      </aside>

      <div className="app-admin-main">
        <div className="app-admin-topbar">
          <button ref={menuButton} type="button" aria-label="Mở menu quản trị" aria-controls="admin-navigation" aria-expanded={open} onClick={() => setOpen(true)}>
            <Menu size={20} />
          </button>
          <strong>Badminton<b>Shop</b></strong>
        </div>
        <main className="app-admin-content">{children}</main>
      </div>
    </div>
  );
}
