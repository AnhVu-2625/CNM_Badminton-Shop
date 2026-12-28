import { UserRound, AtSign, Mail, Phone, LockKeyhole, ShieldCheck, ArrowRight } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../../../services/api";
import { demoMode } from "../../../services/demo";
import { useAuth } from "../../../shared/auth/AuthProvider";
import { authError } from "../services/errors";
import { PASSWORD_REQUIREMENTS, passwordConfirmationError, formValidationError, clearFormValidationError } from "../services/validation";
import "../authentication.css";
import { AuthScene } from "../components/AuthScene";

type Pending = {
  email: string;
  challenge: string;
  expiresAt: number;
  resendAt: number;
};
type Challenge = {
  email: string;
  challenge: string;
  expires_in: number;
  resend_after: number;
  delivery_status?: "pending" | "sending" | "sent" | "failed" | "cancelled";
};
const fieldDetails = {
  name: { icon: UserRound, placeholder: "Nguyễn Minh Anh" },
  username: { icon: AtSign, placeholder: "minhanh" },
  email: { icon: Mail, placeholder: "ban@example.com" },
  phone: { icon: Phone, placeholder: "Không bắt buộc" },
  password: { icon: LockKeyhole, placeholder: "Tạo mật khẩu an toàn" },
  password_confirmation: { icon: ShieldCheck, placeholder: "Nhập lại mật khẩu" },
};
const initial = {
  name: "",
  username: "",
  email: "",
  phone: "",
  password: "",
  password_confirmation: "",
};

export function Register() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [form, setForm] = useState(initial);
  const [pending, setPending] = useState<Pending | null>(null);
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [clock, setClock] = useState(() => Date.now());
  useEffect(() => {
    if (!pending) return;
    const timer = window.setInterval(() => setClock(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [pending]);
  const resendIn = pending
    ? Math.max(0, Math.ceil((pending.resendAt - clock) / 1000))
    : 0;
  const expiresIn = pending
    ? Math.max(0, Math.ceil((pending.expiresAt - clock) / 1000))
    : 0;

  function acceptChallenge(data: Challenge) {
    const now = Date.now();
    setPending({
      email: data.email,
      challenge: data.challenge,
      expiresAt: now + data.expires_in * 1000,
      resendAt: now + data.resend_after * 1000,
    });
    setClock(now);
    setOtp("");
    setForm((s) => ({ ...s, password: "", password_confirmation: "" }));
    const failed = data.delivery_status === "failed";
    setError(
      failed
        ? "Chưa gửi được email xác minh. Tài khoản chưa được tạo. Bạn có thể gửi lại mã sau thời gian chờ."
        : "",
    );
    setMessage(
      failed
        ? ""
        : data.delivery_status === "sent"
          ? "Đã gửi mã 6 chữ số. Hãy kiểm tra Hộp thư đến hoặc Spam rồi nhập mã để hoàn tất tạo tài khoản."
          : "Đã tiếp nhận yêu cầu gửi mã. Hãy đợi email có mã 6 chữ số trước khi xác minh. Tài khoản chỉ được tạo sau khi nhập đúng mã.",
    );
  }

  async function requestCode(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setError("");
    setMessage("");
    const validationError = passwordConfirmationError(form.password, form.password_confirmation);
    if (validationError) {
      setError(validationError);
      return;
    }
    setBusy(true);
    try {
      const response = await api.post("/auth/register", form);
      acceptChallenge(response.data.data);
    } catch (e) {
      setError(authError(e, "Không thể bắt đầu đăng ký. Vui lòng thử lại."));
    } finally {
      setBusy(false);
    }
  }

  async function verify(event: FormEvent) {
    event.preventDefault();
    if (!pending || busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await api.post("/auth/register/verify-otp", {
        email: pending.email,
        challenge: pending.challenge,
        otp,
      });
      login(response.data.data.token, response.data.data.user);
      nav("/account", { replace: true });
    } catch (e) {
      setError(authError(e, "Không thể xác minh đăng ký."));
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    if (!pending || busy || resendIn > 0) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await api.post("/auth/register/resend-otp", {
        email: pending.email,
        challenge: pending.challenge,
      });
      acceptChallenge(response.data.data);
    } catch (e) {
      const seconds = Number(
        (e as { response?: { data?: { retry_after?: number } } }).response?.data
          ?.retry_after,
      );
      if (seconds > 0)
        setPending((s) => s && { ...s, resendAt: Date.now() + seconds * 1000 });
      setError(authError(e, "Không thể gửi lại mã xác minh."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthScene mode="register">
      <section className="tv1-auth-card tv1-auth-register">
        <span className="tv1-auth-form-eyebrow">HẸN BẠN TRÊN SÂN CẦU</span>
        <h1>Đăng ký tài khoản</h1>
        {demoMode ? (
          <p>
            Đăng ký cần xác minh email qua máy chủ. Vui lòng mở bản website kết
            nối API để tạo tài khoản.
          </p>
        ) : (
          <>
            <ol className="tv1-register-steps" aria-label="Tiến trình đăng ký">
              <li className={pending ? "is-complete" : "is-current"} aria-current={!pending ? "step" : undefined}><span>01</span> Thông tin</li>
              <li className={pending ? "is-current" : ""} aria-current={pending ? "step" : undefined}><span>02</span> Xác minh email</li>
            </ol>
            {error && (
              <p role="alert" className="tv1-note tv1-error">
                {error}
              </p>
            )}
            {message && (
              <p role="status" className="tv1-note">
                {message}
              </p>
            )}
            {pending ? (
              <form onSubmit={verify}>
                <p>
                  Mã được yêu cầu gửi tới <strong>{pending.email}</strong>. Tài
                  khoản chỉ được tạo khi mã được xác minh thành công.
                </p>
                <div className="tv1-form">
                  <label>
                    Mã xác minh email
                    <input
                      autoFocus
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      pattern="[0-9]{6}"
                      minLength={6}
                      maxLength={6}
                      required
                      value={otp}
                      onChange={(e) =>
                        setOtp(e.target.value.replace(/[^0-9]/g, ""))
                      }
                    />
                  </label>
                </div>
                <p>
                  {expiresIn > 0
                    ? `Mã có hiệu lực trong ${expiresIn} giây.`
                    : "Mã đã hết hạn. Hãy yêu cầu gửi lại mã."}
                </p>
                <div className="tv1-actions tv1-registration-actions">
                  <button
                    type="submit"
                    disabled={busy || otp.length !== 6 || expiresIn === 0}
                  >
                    {busy ? "Đang xử lý..." : "Xác minh và tạo tài khoản"}
                  </button>
                  <button
                    type="button"
                    disabled={busy || resendIn > 0}
                    onClick={() => void resend()}
                  >
                    {resendIn > 0 ? `Gửi lại sau ${resendIn}s` : "Gửi lại mã"}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setPending(null);
                      setOtp("");
                      setError("");
                      setMessage("");
                    }}
                  >
                    Sửa thông tin đăng ký
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={requestCode} onInvalidCapture={(event) => setError(formValidationError(event))} onInput={clearFormValidationError}>
                <p className="tv1-register-intro">Tạo hồ sơ của bạn. Một bước gần hơn đến sân cầu.</p>
                <div className="tv1-form">
                  {(
                    [
                      ["name", "Họ tên"],
                      ["username", "Tên đăng nhập"],
                      ["email", "Email"],
                      ["phone", "Số điện thoại"],
                      ["password", "Mật khẩu"],
                      ["password_confirmation", "Xác nhận mật khẩu"],
                    ] as const
                  ).map(([key, label]) => {
                    const FieldIcon = fieldDetails[key].icon;
                    return (
                    <label key={key}>
                      <span className="tv1-register-label">{label} {key !== "phone" && <span aria-hidden="true">*</span>}</span>
                      <span className="tv1-register-input">
                      <FieldIcon size={17} aria-hidden="true" />
                      <input
                        placeholder={fieldDetails[key].placeholder}
                        aria-describedby={key.includes("password") ? "register-password-help" : undefined}
                        type={
                          key.includes("password")
                            ? "password"
                            : key === "email"
                              ? "email"
                              : key === "phone"
                                ? "tel"
                                : "text"
                        }
                        autoComplete={
                          key.includes("password")
                            ? "new-password"
                            : key === "email"
                              ? "email"
                              : key === "username"
                                ? "username"
                                : key === "name"
                                  ? "name"
                                  : "tel"
                        }
                        required={key !== "phone"}
                        minLength={
                          key.includes("password")
                            ? 8
                            : key === "username"
                              ? 3
                              : undefined
                        }
                        maxLength={
                          key.includes("password")
                            ? 128
                            : key === "username"
                              ? 60
                              : key === "phone"
                                ? 20
                                : key === "email"
                                  ? 255
                                  : 120
                        }
                        value={form[key]}
                        onChange={(e) =>
                          setForm({ ...form, [key]: e.target.value })
                        }
                      />
                      </span>
                    </label>
                    );
                  })}
                </div>
                <p id="register-password-help" className="tv1-register-password-help"><ShieldCheck size={16} aria-hidden="true" /><span>{PASSWORD_REQUIREMENTS}</span></p>
                <div className="tv1-actions tv1-registration-actions">
                  <button type="submit" disabled={busy}>
                    {busy ? "Đang xử lý..." : <>Tiếp tục <ArrowRight size={18} aria-hidden="true" /></>}
                  </button>
                </div>
                <p className="tv1-register-email-help">Mã xác minh sẽ được gửi đến email của bạn.</p>
              </form>
            )}
          </>
        )}
        <p>
          Đã có tài khoản? <Link to="/login">Đăng nhập</Link>
        </p>
      </section>
    </AuthScene>
  );
}
