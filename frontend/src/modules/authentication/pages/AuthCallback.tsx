import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../../../services/api";
import { useAuth } from "../../../shared/auth/AuthProvider";
import { consumeOAuthState } from "../services/oauthState";
import { authError } from "../services/errors";
export function AuthCallback() {
  const { login } = useAuth();
  const nav = useNavigate();
  const started = useRef(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const params = new URLSearchParams(window.location.hash.slice(1));
    const code = params.get("code");
    const validState = consumeOAuthState(params.get("state"), sessionStorage);
    window.history.replaceState(null, "", window.location.pathname);
    if (!code || !validState) {
      setError("Phiên đăng nhập không hợp lệ. Vui lòng thử lại.");
      return;
    }
    api
      .post("/auth/social/exchange", { code })
      .then((r) => {
        login(r.data.data.token, r.data.data.user);
        nav("/account", { replace: true });
      })
      .catch((e) =>
        setError(authError(e, "Không thể hoàn tất đăng nhập mạng xã hội.")),
      );
  }, [login, nav]);
  return (
    <main className="container-page" style={{ padding: 40 }}>
      {error ? (
        <>
          <p role="alert">{error}</p>
          <Link to="/login">Quay lại đăng nhập</Link>
        </>
      ) : (
        <p role="status">Đang xử lý đăng nhập...</p>
      )}
    </main>
  );
}
