import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../../services/api";
import { authError } from "../services/errors";
import { PASSWORD_REQUIREMENTS, passwordConfirmationError, emailValidationError, formValidationError, clearFormValidationError } from "../services/validation";
import "../authentication.css";
export function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [cooldown, setCooldown] = useState(0);
  useEffect(() => {
    if (!cooldown) return;
    const timer = window.setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);
  async function run(work: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await work();
    } catch (e) {
      setError(authError(e));
    } finally {
      setBusy(false);
    }
  }
  function send() {
    const validationError = emailValidationError(email);
    if (validationError) {
      setError(validationError);
      return;
    }
    void run(async () => {
      const r = await api.post("/auth/forgot-password", { email });
      setMessage(r.data.message);
      setStep(1);
      setCooldown(60);
      setResetToken("");
      setOtp("");
    });
  }
  return (
    <main className="tv1-page" style={{ maxWidth: 600 }}>
      <section className="tv1-card">
        <h1>Quên mật khẩu</h1>
        <p>Nhận mã qua email, xác minh rồi đặt mật khẩu mới.</p>
        {message && (
          <p role="status" className="tv1-note">
            {message}
          </p>
        )}
        {error && (
          <p role="alert" className="tv1-note tv1-error">
            {error}
          </p>
        )}
        {step < 3 && (
          <>
            <label className="label" htmlFor="reset-email">
              Email
            </label>
            <input
              id="reset-email"
              className="input"
              type="email"
              value={email}
              required
              disabled={step > 0}
              onChange={(e) => setEmail(e.target.value)}
            />
          </>
        )}
        {step === 0 && (
          <form
              onInvalidCapture={(event) => setError(formValidationError(event))}
              onInput={clearFormValidationError}
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
          >
            <div className="tv1-actions">
              <button type="submit" disabled={busy}>
                Gửi mã OTP
              </button>
            </div>
          </form>
        )}
        {step === 1 && (
          <>
            <form
              onInvalidCapture={(event) => setError(formValidationError(event))}
              onInput={clearFormValidationError}
              onSubmit={(e) => {
                e.preventDefault();
                void run(async () => {
                  const r = await api.post("/auth/verify-otp", { email, otp });
                  setResetToken(r.data.data.reset_token);
                  setStep(2);
                  setMessage("Đã xác minh. Mời đặt mật khẩu mới.");
                });
              }}
            >
              <label className="label" htmlFor="reset-otp">
                Mã OTP 6 chữ số (có hiệu lực 60 giây)
              </label>
              <input
                id="reset-otp"
                className="input"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
                required
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
              />
              <div className="tv1-actions">
                <button type="submit" disabled={busy}>
                  Xác minh
                </button>
                <button
                  type="button"
                  disabled={busy || cooldown > 0}
                  onClick={send}
                >
                  {cooldown
                    ? "Gửi lại sau " + cooldown + " giây"
                    : "Gửi lại mã"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStep(0);
                    setMessage("");
                  }}
                >
                  Đổi email
                </button>
              </div>
            </form>
          </>
        )}
        {step === 2 && (
          <form
              onInvalidCapture={(event) => setError(formValidationError(event))}
              onInput={clearFormValidationError}
            onSubmit={(e) => {
              e.preventDefault();
              void run(async () => {
                const validationError = passwordConfirmationError(password, confirmation);
                if (validationError) {
                  setError(validationError);
                  return;
                }
                const r = await api.post("/auth/reset-password", {
                  email,
                  reset_token: resetToken,
                  password,
                  password_confirmation: confirmation,
                });
                setPassword("");
                setConfirmation("");
                setResetToken("");
                setStep(3);
                setMessage(r.data.message);
              });
            }}
          >
            <p>{PASSWORD_REQUIREMENTS}</p>
            <div className="tv1-form">
              <label>
                Mật khẩu mới
                <input
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={128}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </label>
              <label>
                Nhập lại mật khẩu
                <input
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={128}
                  required
                  value={confirmation}
                  onChange={(e) => setConfirmation(e.target.value)}
                />
              </label>
            </div>
            <div className="tv1-actions">
              <button type="submit" disabled={busy}>
                Lưu mật khẩu mới
              </button>
            </div>
          </form>
        )}
        <Link to="/login">Quay lại đăng nhập</Link>
      </section>
    </main>
  );
}
