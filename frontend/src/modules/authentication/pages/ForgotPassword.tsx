import { useState } from "react";
import { api } from "../../../services/api";

export function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const reqOtp = async () => {
    setErr("");
    setMsg("");
    try {
      const r = await api.post("/auth/forgot-password", { email });
      setMsg(r.data.message);
    } catch (e: any) {
      setErr(e?.response?.data?.message || "Lỗi");
    }
  };

  const verify = async () => {
    setErr("");
    try {
      const r = await api.post("/auth/verify-otp", { email, otp });
      setResetToken(r.data.data.reset_token);
      setMsg("OTP hợp lệ, hãy đặt mật khẩu mới.");
    } catch (e: any) {
      setErr(e?.response?.data?.message || "OTP không hợp lệ");
    }
  };

  const reset = async () => {
    setErr("");
    try {
      const r = await api.post("/auth/reset-password", {
        email,
        reset_token: resetToken,
        password,
        password_confirmation: password2,
      });
      setMsg(r.data.message);
    } catch (e: any) {
      setErr(e?.response?.data?.message || "Không thể đặt lại mật khẩu");
    }
  };

  return (
    <div
      className="container-page"
      style={{ padding: "40px 20px", maxWidth: 560 }}
    >
      <div className="card" style={{ padding: 28 }}>
        <h1 style={{ marginTop: 0, color: "#102A43" }}>Quên mật khẩu</h1>

        <label className="label">Email</label>
        <input
          className="input"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />

        <button
          className="btn-primary"
          style={{ marginTop: 10 }}
          onClick={reqOtp}
        >
          Gửi OTP
        </button>

        <div style={{ height: 12 }} />

        <label className="label">OTP</label>
        <input
          className="input"
          value={otp}
          onChange={(e) => setOtp(e.target.value)}
        />

        <button
          className="btn-outline"
          style={{ marginTop: 10 }}
          onClick={verify}
        >
          Xác minh OTP
        </button>

        {resetToken && (
          <>
            <div style={{ height: 12 }} />
            <label className="label">Mật khẩu mới</label>
            <input
              className="input"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <label className="label" style={{ marginTop: 10 }}>
              Xác nhận mật khẩu
            </label>
            <input
              className="input"
              type="password"
              value={password2}
              onChange={(e) => setPassword2(e.target.value)}
            />
            <button
              className="btn-primary"
              style={{ marginTop: 10 }}
              onClick={reset}
            >
              Đổi mật khẩu
            </button>
          </>
        )}

        {msg && <div style={{ marginTop: 10, color: "#087E8B" }}>{msg}</div>}

        {err && <div style={{ marginTop: 10, color: "#c0392b" }}>{err}</div>}
      </div>
    </div>
  );
}
