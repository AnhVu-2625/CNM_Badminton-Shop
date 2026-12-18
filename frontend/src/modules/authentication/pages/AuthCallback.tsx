import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../../services/api";

import { useAuth } from "../../../shared/auth/AuthProvider";
export function AuthCallback() {
  const { login } = useAuth();
  const nav = useNavigate();

  useEffect(() => {
    const token = new URLSearchParams(location.search).get("token");
    if (token) {
      localStorage.setItem("token", token);
      api
        .get("/auth/me")
        .then((r) => {
          login(token, r.data.data);
          nav("/");
        })
        .catch(() => nav("/login?error=social_failed"));
    } else {
      nav("/login");
    }
  }, []);

  return (
    <div className="container-page" style={{ padding: 40 }}>
      Đang xử lý đăng nhập...
    </div>
  );
}
