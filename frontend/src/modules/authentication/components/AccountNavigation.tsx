import { NavLink } from "react-router-dom";
import { useAuth } from "../../../shared/auth/AuthProvider";
import "../authentication.css";
export function AccountNavigation() {
  const { user } = useAuth();
  const admin = user?.roles.includes("ADMIN");
  const employee = user?.roles.includes("EMPLOYEE");
  return (
    <nav className="tv1-navigation" aria-label="Tài khoản và quản lý">
      <NavLink to="/account">Hồ sơ của tôi</NavLink>
      {admin && (
        <>
          <NavLink to="/admin/users">Người dùng</NavLink>
          <NavLink to="/admin/emails">Gửi email</NavLink>
        </>
      )}
      {!admin && employee && (
        <NavLink to="/employee/customers">Tra cứu khách hàng</NavLink>
      )}
      {(admin || employee) && (
        <NavLink to="/admin" end>
          Tổng quan cửa hàng
        </NavLink>
      )}
    </nav>
  );
}
