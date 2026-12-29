import {
  Boxes,
  CheckSquare,
  LayoutDashboard,
  Menu,
  MessageSquareQuote,
  Package,
  ShoppingCart,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import "../styles/admin.css";

import { useAuth } from "../auth/AuthProvider";
export function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const menuButton = useRef<HTMLButtonElement>(null);
  const sidebar = useRef<HTMLElement>(null);
  const showLabels = open || mobileOpen;
  useEffect(() => {
    const media = window.matchMedia("(max-width: 1000px)");
    const resize = () => {
      if (!media.matches) setMobileOpen(false);
    };
    media.addEventListener("change", resize);
    return () => media.removeEventListener("change", resize);
  }, []);
  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);
  useEffect(() => {
    if (!mobileOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusFrame = requestAnimationFrame(() => {
      sidebar.current?.querySelector<HTMLButtonElement>("button")?.focus();
    });
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileOpen(false);
    };
    document.addEventListener("keydown", escape);
    return () => {
      cancelAnimationFrame(focusFrame);
      document.removeEventListener("keydown", escape);
      document.body.style.overflow = previousOverflow;
      menuButton.current?.focus();
    };
  }, [mobileOpen]);

  const isAdmin = user?.roles.includes("ADMIN");

  const items = [
    { to: "/admin", label: "Dashboard", icon: <LayoutDashboard size={18} /> },

    { to: "/admin/products", label: "Sản phẩm", icon: <Package size={18} /> },

    {
      to: "/admin/approvals",
      label: "Duyệt sản phẩm",
      icon: <CheckSquare size={18} />,
    },

    {
      to: "/admin/orders",
      label: "Đơn hàng",
      icon: <ShoppingCart size={18} />,
    },

    { to: "/admin/inventory", label: "Tồn kho", icon: <Boxes size={18} /> },

    ...(isAdmin
      ? [
          {
            to: "/admin/reviews",
            label: "Đánh giá",
            icon: <MessageSquareQuote size={18} />,
          },
        ]
      : []),
  ];

  return (
    <div
      className="app-admin"
      style={{ display: "flex", minHeight: "100vh", background: "#F5F7FA" }}
    >
      {mobileOpen && (
        <button
          type="button"
          className="admin-backdrop"
          aria-label="Đóng menu quản trị"
          onClick={() => setMobileOpen(false)}
        />
      )}
      <aside
        id="admin-navigation"
        ref={sidebar}
        className={`app-admin-sidebar${mobileOpen ? " is-open" : ""}`}
        onKeyDown={(event) => {
          if (event.key === "Escape") setMobileOpen(false);
          if (event.key === "Tab" && mobileOpen) {
            const items = sidebar.current?.querySelectorAll<HTMLElement>(
              "a[href], button:not([disabled])",
            );
            if (!items?.length) return;
            const first = items[0],
              last = items[items.length - 1];
            if (event.shiftKey && document.activeElement === first) {
              event.preventDefault();
              last.focus();
            }
            if (!event.shiftKey && document.activeElement === last) {
              event.preventDefault();
              first.focus();
            }
          }
        }}
        style={{
          width: open ? 250 : 78,
          background: "#102A43",
          color: "white",
          padding: "18px 14px",
          transition: ".2s",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 20,
          }}
        >
          {showLabels && (
            <div style={{ fontWeight: 800, fontSize: 20 }}>
              Badminton<span style={{ color: "#B7E34B" }}>Shop</span>
            </div>
          )}

          <button
            className="btn-outline"
            style={{
              padding: 8,
              background: "transparent",
              color: "white",
              borderColor: "rgba(255,255,255,.2)",
            }}
            aria-label={
              mobileOpen ? "Đóng menu quản trị" : "Thu gọn hoặc mở rộng menu"
            }
            onClick={() => {
              if (window.matchMedia("(max-width: 1000px)").matches)
                setMobileOpen(false);
              else setOpen((o) => !o);
            }}
          >
            <Menu size={16} />
          </button>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {items.map((it) => (
            <Link
              key={it.to}
              to={it.to}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                padding: "11px 12px",
                borderRadius: 10,
                color: "#d9e7f2",
                background:
                  location.pathname === it.to
                    ? "rgba(8,126,139,.35)"
                    : "transparent",
              }}
            >
              {it.icon}
              {showLabels && <span>{it.label}</span>}
            </Link>
          ))}
        </div>

        <div
          style={{
            marginTop: 24,
            borderTop: "1px solid rgba(255,255,255,.12)",
            paddingTop: 14,
            fontSize: 13,
            color: "#c6d7e5",
          }}
        >
          {showLabels && (
            <div style={{ marginBottom: 10 }}>
              {user?.name}
              <div style={{ opacity: 0.7 }}>
                {isAdmin ? "Admin" : "Nhân viên"}
              </div>
            </div>
          )}

          <Link to="/" style={{ display: "block", marginBottom: 10 }}>
            ← Về cửa hàng
          </Link>

          <button
            onClick={logout}
            className="btn-outline"
            style={{
              padding: "8px 10px",
              background: "transparent",
              color: "white",
              borderColor: "rgba(255,255,255,.2)",
            }}
          >
            Đăng xuất
          </button>
        </div>
      </aside>

      <div className="app-admin-main" style={{ flex: 1, minWidth: 0 }}>
        <div
          className="app-admin-topbar"
          style={{
            background: "white",
            borderBottom: "1px solid #e7ebef",
            padding: "16px 22px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <button
            ref={menuButton}
            type="button"
            className="admin-mobile-toggle btn-outline"
            aria-label="Mở menu quản trị"
            aria-controls="admin-navigation"
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen(true)}
          >
            <Menu size={20} />
          </button>
          <div style={{ fontWeight: 700, color: "#102A43" }}>
            Khu vực quản trị
          </div>

          <div style={{ fontSize: 14, color: "#627d98" }}>
            {new Date().toLocaleDateString("vi-VN")}
          </div>
        </div>

        <main className="app-admin-content" style={{ padding: 22 }}>
          {children}
        </main>
      </div>
    </div>
  );
}
