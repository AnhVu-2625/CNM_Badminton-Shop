import { Menu, X } from "lucide-react";
import { Fragment, useEffect, useRef, useState } from "react";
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
import { WorkspacePermissions, useWorkspacePermissions, workspacePermission } from "../auth/WorkspacePermissions";
import "../styles/admin.css";

const ITEMS = [
  { to: "/admin", label: "Tổng quan", icon: overviewIcon, group: "CỬA HÀNG" },
  { to: "/admin/orders", label: "Đơn hàng", icon: ordersIcon, group: "CỬA HÀNG" },
  { to: "/admin/counter", label: "Bán tại quầy", icon: storefrontIcon, group: "CỬA HÀNG" },
  { to: "/admin/products", label: "Sản phẩm", icon: productsIcon, group: "CỬA HÀNG" },
  { to: "/admin/approvals", label: "Duyệt sản phẩm", icon: approvalsIcon, group: "CỬA HÀNG" },
  { to: "/admin/inventory", label: "Tồn kho", icon: stockIcon, group: "VẬN HÀNH" },
  { to: "/admin/payments", label: "Thanh toán", icon: ordersIcon, group: "VẬN HÀNH" },
  { to: "/admin/promotions", label: "Khuyến mãi", icon: productsIcon, group: "VẬN HÀNH" },
  { to: "/admin/reviews", label: "Đánh giá", icon: approvalsIcon, adminOnly: true, group: "VẬN HÀNH" },
  { to: "/admin/reports", label: "Báo cáo", icon: reportsIcon, group: "VẬN HÀNH" },
  { to: "/admin/users", label: "Người dùng", icon: overviewIcon, adminOnly: true, group: "QUẢN LÝ" },
  { to: "/employee/customers", label: "Khách hàng", icon: overviewIcon, employeeOnly: true, group: "QUẢN LÝ" },
  { to: "/admin/emails", label: "Nhật ký email", icon: ordersIcon, adminOnly: true, group: "QUẢN LÝ" },
  { to: "/admin/utilities", label: "Tiện ích cầu lông", icon: productsIcon, adminOnly: true, group: "QUẢN LÝ" },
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
  return <WorkspacePermissions><AdminWorkspace>{children}</AdminWorkspace></WorkspacePermissions>;
}

function AdminWorkspace({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const { can, loading: permissionsLoading, failed: permissionsFailed } = useWorkspacePermissions();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const sidebar = useRef<HTMLElement>(null);
  const waiting = useWaiting(pathname);
  const isAdmin = !!user?.roles.includes("ADMIN");
  const items = ITEMS.filter((item) => (isAdmin || !item.adminOnly) && (!item.employeeOnly || !isAdmin))
    .map((item) => !isAdmin && item.to === "/admin/approvals" ? { ...item, to: "/admin/product-requests", label: "Yêu cầu của tôi" } : item)
    .filter((item) => { const permission = workspacePermission(item.to); return !permission || can(permission); });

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
          {items.map((item, index) => (
            <Fragment key={item.to}>
            {(index === 0 || items[index - 1].group !== item.group) && <span className="admin-nav-label">{item.group}</span>}
            <Link key={item.to} to={item.to} aria-current={here(item.to) ? "page" : undefined}>
              <img src={item.icon} alt="" />
              {item.label}
              {waiting[item.to] > 0 && <span aria-label={`${waiting[item.to]} đang chờ`}>{waiting[item.to]}</span>}
            </Link>
            </Fragment>
          ))}
        </nav>
        <div className="admin-account">
          <Link to="/account" className="admin-profile-link" aria-label="Hồ sơ của tôi"><p><strong>{user?.name}</strong><span>{isAdmin ? "Quản trị viên" : "Nhân viên"}</span></p></Link>
          <Link to="/"><img src={storefrontIcon} alt="" />Xem trang cửa hàng</Link>
          <button type="button" onClick={logout}>Đăng xuất</button>
        </div>
      </aside>

      <div className="app-admin-main">
        <div className="app-admin-topbar">
          <button ref={menuButton} type="button" aria-label="Mở menu quản trị" aria-controls="admin-navigation" aria-expanded={open} onClick={() => setOpen(true)}>
            <Menu size={20} />
          </button>
          <div className="admin-context"><span>Không gian quản lý</span><strong>{[...items].reverse().find((item) => here(item.to))?.label ?? "Chi tiết"}</strong></div>
          <Link className="admin-top-store" to="/">Xem cửa hàng ↗</Link>
        </div>
        <main className="app-admin-content">{permissionsLoading ? <p role="status">Đang kiểm tra quyền truy cập…</p>
          : permissionsFailed ? <div role="alert">Không tải được quyền truy cập. Vui lòng tải lại trang hoặc đăng nhập lại.</div>
          : workspacePermission(pathname) && !can(workspacePermission(pathname)!) ? <section className="tv1-card" role="alert"><h2>Bạn chưa được cấp quyền truy cập mục này</h2><p>Liên hệ quản trị viên để được cấp quyền phù hợp.</p><Link to="/admin">Về tổng quan</Link></section>
          : children}</main>
      </div>
    </div>
  );
}
