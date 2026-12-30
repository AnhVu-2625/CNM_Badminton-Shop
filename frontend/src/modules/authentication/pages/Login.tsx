import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../../../services/api";
import { demoMode } from "../../../services/demo";
import { beginOAuthState } from "../services/oauthState";
import { socialErrorMessage } from "../services/socialErrors";
import { authError } from "../services/errors";
import { formValidationError, clearFormValidationError } from "../services/validation";
import { demoHome } from "../demo/session";
import { AuthScene } from "../components/AuthScene";

import { useAuth } from "../../../shared/auth/AuthProvider";
export function Login() {
  const { login, user } = useAuth();
  const nav = useNavigate();

  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState(
    socialErrorMessage(new URLSearchParams(window.location.search).get("error"), new URLSearchParams(window.location.search).get("support")),
  );
  const [busy, setBusy] = useState(false);
  const [providers, setProviders] = useState<Record<string, boolean>>({});
  useEffect(() => {
    if (!demoMode)
      api
        .get("/auth/providers")
        .then((r) => setProviders(r.data.data))
        .catch(() => {});
  }, []);

  const submit = async (e: any) => {
    e.preventDefault();
    setErr("");
    setBusy(true);
    try {
      const r = await api.post("/auth/login", { login: loginId, password });
      login(r.data.data.token, r.data.data.user);
      const roles = r.data.data.user.roles || [];
      nav(
        demoMode
          ? demoHome(r.data.data.user)
          : roles.includes("ADMIN") || roles.includes("EMPLOYEE")
            ? roles.includes("ADMIN")
              ? "/admin/users"
              : "/employee/customers"
            : "/account",
      );
    } catch (e: any) {
      setErr(authError(e, "Đăng nhập thất bại"));
    } finally {
      setBusy(false);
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
      `/auth/${p}/redirect?client_state=${encodeURIComponent(beginOAuthState(sessionStorage))}`;
  };

  return (
    <AuthScene mode="login">
      <div className="tv1-auth-card tv1-auth-login">
        <span className="tv1-auth-form-eyebrow">CHÀO MỪNG BẠN TRỞ LẠI</span>
        <h1>Đăng nhập</h1>
        {new URLSearchParams(window.location.search).has(
          "password_changed",
        ) && <p role="status">Đã đổi mật khẩu. Vui lòng đăng nhập lại.</p>}
        {user && (
          <p>
            <Link to="/account">Mở hồ sơ của tôi</Link>
          </p>
        )}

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

        <form onSubmit={submit} onInvalidCapture={(event) => setErr(formValidationError(event))} onInput={clearFormValidationError}>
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
            disabled={busy}
          >
            Đăng nhập
          </button>
        </form>

        <div style={{ display: "flex", gap: 10, marginTop: 12 }}>
          <button
            className="btn-outline"
            style={{ flex: 1 }}
            onClick={() => social("google")}
            disabled={!demoMode && !providers.google}
            title={
              providers.google
                ? "Đăng nhập Google"
                : "Đăng nhập Google hiện chưa khả dụng"
            }
          >
            Google
          </button>

          <button
            className="btn-outline"
            style={{ flex: 1 }}
            onClick={() => social("facebook")}
            disabled={!demoMode && !providers.facebook}
            title={
              providers.facebook
                ? "Đăng nhập Facebook"
                : "Đăng nhập Facebook hiện chưa khả dụng"
            }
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

        {demoMode && (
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
            Tài khoản mẫu: admin / staff / customer. Mật khẩu chung:
            Password@123
          </div>
        )}
      </div>
    </AuthScene>
  );
}
