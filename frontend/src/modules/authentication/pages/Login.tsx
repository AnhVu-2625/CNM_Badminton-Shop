import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../../../services/api";
import { demoMode } from "../../../services/demo";
import { demoHome } from "../demo/session";

import { useAuth } from "../../../shared/auth/AuthProvider";
export function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  // Where the customer was going, e.g. /login?next=/cart. Only paths inside this site are followed.
  const wanted = useSearchParams()[0].get("next") || "";
  const next = /^\/(?![/\\])/.test(wanted) ? wanted : null;

  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");

  const submit = async (e: any) => {
    e.preventDefault();
    setErr("");
    try {
      const r = await api.post("/auth/login", { login: loginId, password });
      login(r.data.data.token, r.data.data.user);
      const roles = r.data.data.user.roles || [];
      nav(
        next && roles.includes("CUSTOMER")
          ? next
          : demoMode
            ? demoHome(r.data.data.user)
            : roles.includes("ADMIN") || roles.includes("EMPLOYEE")
              ? "/admin"
              : "/",
      );
    } catch (e: any) {
      setErr(e?.response?.data?.message || "Đăng nhập thất bại");
    }
  };

  const social = (p: string) => {
    if (demoMode) {
      setErr(
        "Google/Facebook cần cấu hình OAuth thật. Hãy dùng tài khoản mẫu bên dưới.",
      );
      return;
    }
    window.location.href =
      (import.meta.env.VITE_API_URL || "http://localhost:8000/api/v1") +
      `/auth/${p}/redirect`;
  };

  return (
    <div
      className="container-page"
      style={{ padding: "40px 20px", maxWidth: 520 }}
    >
      <div className="card" style={{ padding: 28 }}>
        <h1 style={{ marginTop: 0, color: "#102A43" }}>Đăng nhập</h1>

        {demoMode && (
          <div
            style={{
              background: "#e8f6f7",
              padding: 16,
              borderRadius: 10,
              marginBottom: 20,
              fontSize: 14,
            }}
          >
            Đăng nhập bằng tài khoản mẫu để sử dụng website. Mọi thay đổi chỉ
            được lưu trên trình duyệt.
          </div>
        )}

        <p style={{ color: "#627d98" }}>Quản lý shop hoặc mua sắm nhanh hơn.</p>

        <form onSubmit={submit}>
          <div style={{ marginBottom: 12 }}>
            <label className="label" htmlFor="login-id">
              Email hoặc username
            </label>
            <input
              id="login-id"
              className="input"
              autoComplete="username"
              required
              placeholder="admin, staff hoặc customer"
              value={loginId}
              onChange={(e) => setLoginId(e.target.value)}
            />
          </div>

          <div style={{ marginBottom: 12 }}>
            <label className="label" htmlFor="login-password">
              Mật khẩu
            </label>
            <input
              id="login-password"
              className="input"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          {err && (
            <div style={{ color: "#c0392b", marginBottom: 10 }}>{err}</div>
          )}

          <button
            className="btn-primary"
            style={{ width: "100%" }}
            type="submit"
          >
            Đăng nhập
          </button>
        </form>

        <div style={{ display: "flex", gap: 10, marginTop: 12 }}>
          <button
            className="btn-outline"
            style={{ flex: 1 }}
            onClick={() => social("google")}
          >
            Google
          </button>

          <button
            className="btn-outline"
            style={{ flex: 1 }}
            onClick={() => social("facebook")}
          >
            Facebook
          </button>
        </div>

        <div style={{ marginTop: 14, fontSize: 14, color: "#627d98" }}>
          Chưa có tài khoản?{" "}
          <Link to="/register" style={{ color: "#087E8B", fontWeight: 700 }}>
            Đăng ký
          </Link>{" "}
          ·{" "}
          <Link to="/forgot-password" style={{ color: "#087E8B" }}>
            Quên mật khẩu
          </Link>
        </div>

        <div
          style={{
            marginTop: 14,
            fontSize: 12,
            color: "#7b8794",
            background: "#f8fafc",
            padding: 10,
            borderRadius: 8,
          }}
        >
          Tài khoản mẫu: admin / staff / customer. Mật khẩu chung: Password@123
        </div>
      </div>
    </div>
  );
}
