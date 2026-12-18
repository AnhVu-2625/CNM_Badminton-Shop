import {
  ArrowRight,
  Check,
  CheckCheck,
  ChevronRight,
  ExternalLink,
  LogOut,
  Menu,
  ShieldCheck,
  X,
} from "lucide-react";
import { Link, NavLink } from "react-router-dom";
import "../styles/management.css";
import { useManagement } from "./context";
import { workspaceModules } from "./registry";
import { SparkleMark } from "./ui";
export function WorkspaceLayout() {
  const {
    logout,
    menu,
    admin,
    nav,
    base,
    pendingRequests,
    actor,
    setMenu,
    activeNav,
    section,
    notice,
    setNotice,
  } = useManagement();
  const activeModule = workspaceModules.find(
    (m) => m.key === section && (!m.adminOnly || admin),
  );
  return (
    <div className="mg-app">
      <aside className={"mg-sidebar " + (menu ? "open" : "")}>
        <Link to="/" className="mg-logo">
          Badminton<span>Shop</span>
        </Link>
        <div className="mg-workspace">
          <span className="mg-workspace-icon">
            {admin ? <ShieldCheck size={19} /> : <CheckCheck size={19} />}
          </span>
          <div>
            {admin ? "Quản trị hệ thống" : "Không gian nhân viên"}
            <small>{admin ? "ADMIN WORKSPACE" : "EMPLOYEE WORKSPACE"}</small>
          </div>
        </div>
        <span className="mg-nav-caption">KHÔNG GIAN LÀM VIỆC</span>
        <nav aria-label="Menu quản trị">
          {nav.map((n) => (
            <NavLink
              end={n.key === "dashboard"}
              key={n.key}
              to={base + (n.key === "dashboard" ? "" : "/" + n.key)}
            >
              <n.icon size={18} />
              <span>{n.title}</span>
              {n.key === "approvals" && pendingRequests.length > 0 && (
                <b>{pendingRequests.length}</b>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="mg-sidebar-bottom">
          <div className="mg-support">
            <SparkleMark />
            <span>
              Đúng dụng cụ.
              <br />
              <strong>Trọn đam mê.</strong>
            </span>
          </div>
          <Link to="/">
            <ExternalLink size={16} /> Xem cửa hàng
          </Link>
          <button className="mg-logout" onClick={logout}>
            <LogOut size={17} /> Đăng xuất
          </button>
          <div className="mg-person">
            <span>{admin ? "HA" : "MK"}</span>
            <div>
              {actor}
              <small>{admin ? "Quản trị viên" : "Nhân viên bán hàng"}</small>
            </div>
            <ShieldCheck size={15} />
          </div>
        </div>
      </aside>
      {menu && (
        <button
          className="mg-overlay"
          aria-label="Đóng menu"
          onClick={() => setMenu(false)}
        />
      )}
      <div className="mg-main">
        <header className="mg-topbar">
          <div>
            <button
              className="mg-icon mg-mobile-toggle"
              aria-label="Mở menu quản trị"
              onClick={() => setMenu(!menu)}
            >
              <Menu size={22} />
            </button>
            <span>
              {admin ? "Quản trị" : "Nhân viên"} <ChevronRight size={13} />{" "}
              <strong>{activeNav?.title || "Không có quyền truy cập"}</strong>
            </span>
          </div>
          <div>
            <span className="mg-today">16 tháng 12, 2026</span>
            <span className="mg-role-pill">
              {admin ? "ADMIN" : "NHÂN VIÊN"}
            </span>
            <span className="mg-avatar">{admin ? "HA" : "MK"}</span>
            <button className="mg-header-logout" onClick={logout}>
              <LogOut size={17} />
              <span>Đăng xuất</span>
            </button>
          </div>
        </header>
        <div className="mg-demo-banner">
          <span>
            <span className="mg-live-dot" /> DỮ LIỆU MẪU · Bạn đang đăng nhập
            bằng tài khoản mẫu. Thay đổi lưu trên trình duyệt.
          </span>
          <Link to="/">
            Xem cửa hàng <ArrowRight size={14} />
          </Link>
        </div>
        <div className="mg-content">
          <div className="mg-page-heading">
            <div>
              <span className="mg-eyebrow">
                {admin
                  ? "QUẢN LÝ HIỆU QUẢ. VẬN HÀNH THÔNG MINH."
                  : "MỘT NGÀY LÀM VIỆC, NHIỀU TRẢI NGHIỆM TỐT."}
              </span>
              <h1>
                {section === "dashboard"
                  ? `Chào ${admin ? "Hoàng An" : "Minh Khoa"}, ngày mới tốt lành!`
                  : activeNav?.title || "Không có quyền truy cập"}
              </h1>
              <p>
                {section === "dashboard"
                  ? admin
                    ? "Mọi hoạt động của cửa hàng, trong một góc nhìn."
                    : "Đây là những công việc đang chờ bạn hôm nay."
                  : "Dữ liệu minh họa cho quy trình quản lý shop cầu lông."}
              </p>
            </div>
            <div className="mg-page-actions">
              {activeModule?.Actions && <activeModule.Actions />}
            </div>
          </div>
          {notice && (
            <div role="status" className="mg-notice">
              <Check size={17} />
              {notice}
              <button
                className="mg-icon"
                aria-label="Đóng thông báo"
                onClick={() => setNotice("")}
              >
                <X size={15} />
              </button>
            </div>
          )}
          {!activeModule || !activeNav ? (
            <div className="mg-card mg-empty">
              <h2>Vai trò này không có quyền truy cập mục đã chọn.</h2>
              <Link to={base}>Về tổng quan</Link>
            </div>
          ) : (
            <activeModule.Page />
          )}
          <footer className="mg-footer">
            <span>
              Badminton Shop · {admin ? "Admin" : "Employee"} Workspace
            </span>
            <span>Giao diện demo · Không tạo giao dịch thực tế</span>
          </footer>
        </div>
      </div>

      {workspaceModules
        .filter((m) => !m.adminOnly || admin)
        .map((m) => (m.Dialogs ? <m.Dialogs key={m.key} /> : null))}
    </div>
  );
}
