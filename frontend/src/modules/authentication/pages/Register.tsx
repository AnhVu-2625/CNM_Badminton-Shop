import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../../services/api";

import { useAuth } from "../../../shared/auth/AuthProvider";
export function Register() {
  const { login } = useAuth();
  const nav = useNavigate();

  const [f, setF] = useState({
    name: "",
    username: "",
    email: "",
    phone: "",
    password: "",
    password_confirmation: "",
  });
  const [err, setErr] = useState("");

  const set = (k: string, v: string) => setF((s) => ({ ...s, [k]: v }));

  const submit = async (e: any) => {
    e.preventDefault();
    setErr("");
    try {
      const r = await api.post("/auth/register", f);
      login(r.data.data.token, r.data.data.user);
      nav("/");
    } catch (e: any) {
      setErr(e?.response?.data?.message || "Đăng ký thất bại");
    }
  };

  return (
    <div
      className="container-page"
      style={{ padding: "40px 20px", maxWidth: 560 }}
    >
      <form onSubmit={submit} className="card" style={{ padding: 28 }}>
        <h1 style={{ marginTop: 0, color: "#102A43" }}>Đăng ký</h1>

        {["name", "username", "email", "phone"].map((k) => (
          <div key={k} style={{ marginBottom: 12 }}>
            <label className="label" htmlFor={"register-" + k}>
              {k === "name"
                ? "Họ tên"
                : k === "username"
                  ? "Tên đăng nhập"
                  : k === "email"
                    ? "Email"
                    : "Số điện thoại"}
            </label>
            <input
              id={"register-" + k}
              type={k === "email" ? "email" : k === "phone" ? "tel" : "text"}
              className="input"
              value={(f as any)[k]}
              onChange={(e) => set(k, e.target.value)}
              required={k !== "phone"}
            />
          </div>
        ))}

        <div style={{ marginBottom: 12 }}>
          <label className="label">Mật khẩu</label>
          <input
            className="input"
            type="password"
            value={f.password}
            onChange={(e) => set("password", e.target.value)}
            required
          />
        </div>

        <div style={{ marginBottom: 12 }}>
          <label className="label">Xác nhận mật khẩu</label>
          <input
            className="input"
            type="password"
            value={f.password_confirmation}
            onChange={(e) => set("password_confirmation", e.target.value)}
            required
          />
        </div>

        {err && <div style={{ color: "#c0392b", marginBottom: 10 }}>{err}</div>}

        <button className="btn-primary" type="submit">
          Tạo tài khoản
        </button>
      </form>
    </div>
  );
}
