import { UserRound, MapPin, LockKeyhole, Link2, ArrowUpRight } from "lucide-react";
const profileArtwork = "/images/products/large/yonex-astrox-100zz.webp";
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../../../services/api";
import { useAuth } from "../../../shared/auth/AuthProvider";
import { authError } from "../services/errors";
import { PASSWORD_REQUIREMENTS, passwordConfirmationError, formValidationError, clearFormValidationError } from "../services/validation";
import "../authentication.css";
import { AccountNavigation } from "../components/AccountNavigation";
type Address = {
  id: number;
  receiver_name: string;
  phone: string;
  line1: string;
  line2?: string;
  ward?: string;
  district?: string;
  city: string;
  is_default: boolean;
};
const emptyAddress = {
  receiver_name: "",
  phone: "",
  line1: "",
  line2: "",
  ward: "",
  district: "",
  city: "",
  is_default: false,
};
export function Profile() {
  const { user, token, login, logout } = useAuth();
  const nav = useNavigate();
  const [profile, setProfile] = useState({ name: "", username: "", phone: "" });
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [address, setAddress] = useState(emptyAddress);
  const [editing, setEditing] = useState<number | null>(null);
  const [password, setPassword] = useState({
    current_password: "",
    password: "",
    password_confirmation: "",
  });
  const [providers, setProviders] = useState<Record<string, boolean>>({});
  const [linked, setLinked] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get("/auth/profile");
      const p = data.data;
      setProfile({
        name: p.name,
        username: p.username || "",
        phone: p.phone || "",
      });
      setAddresses(p.addresses);
      setLinked(p.social_accounts.map((a: { provider: string }) => a.provider));
    } catch (e) {
      setError(authError(e));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    if (token) {
      void load();
      api
        .get("/auth/providers")
        .then((r) => setProviders(r.data.data))
        .catch(() => {});
    } else setLoading(false);
  }, [token, load]);
  async function action(work: () => Promise<void>) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await work();
    } catch (e) {
      setError(authError(e));
    } finally {
      setBusy(false);
    }
  }
  if (!user || !token)
    return (
      <div className="tv1-page">
        <div className="tv1-card">
          <h1>Tài khoản của tôi</h1>
          <AccountNavigation />
          <Link to="/login">Đăng nhập để quản lý hồ sơ</Link>
        </div>
      </div>
    );
  return (
    <div className="tv1-profile-scene">
    <div className="tv1-page tv1-profile-page">
      <div className="tv1-profile-hero">
        <div className="tv1-profile-hero-copy">
          <span className="tv1-profile-eyebrow">KHÔNG GIAN CỦA BẠN</span>
          <h1>Tài khoản của tôi</h1>
          <p>Xin chào, {user.name}. Sẵn sàng cho trận cầu tiếp theo?</p>
        </div>
        <div className="tv1-profile-art" aria-hidden="true">
          <div className="tv1-profile-court"><i /></div>
          <img src={profileArtwork} alt="" width={1166} height={1349} decoding="async" />
          <span className="tv1-profile-art-tag">PLAY WITH HEART <ArrowUpRight size={15} /></span>
        </div>
      </div>
      <div className="tv1-profile-toolbar">
      <AccountNavigation />
      <div className="tv1-actions">
        <Link to="/">Tiếp tục mua sắm</Link>
        <Link to="/my-orders">Đơn hàng của tôi</Link>
        <button
          disabled={busy}
          onClick={() => {
            logout();
            nav("/login");
          }}
        >
          Đăng xuất
        </button>
      </div>
      </div>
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
      {loading ? (
        <p role="status">Đang tải hồ sơ...</p>
      ) : (
        <>
          <section className="tv1-card">
            <h2 className="tv1-profile-section-title"><span><UserRound size={20} aria-hidden="true" /></span>Thông tin cá nhân</h2>
            <p>Email: {user.email}</p>
            <form
              onInvalidCapture={(event) => setError(formValidationError(event))}
              onInput={clearFormValidationError}
              onSubmit={(e) => {
                e.preventDefault();
                void action(async () => {
                  const r = await api.put("/auth/profile", profile);
                  login(token, r.data.data);
                  setMessage("Đã lưu hồ sơ.");
                });
              }}
            >
              <div className="tv1-form">
                {(
                  [
                    ["name", "Họ tên"],
                    ["username", "Tên đăng nhập"],
                    ["phone", "Số điện thoại"],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key}>
                    {label}
                    <input
                      value={profile[key]}
                      required={key === "name"}
                      maxLength={
                        key === "name" ? 120 : key === "username" ? 60 : 20
                      }
                      onChange={(e) =>
                        setProfile({ ...profile, [key]: e.target.value })
                      }
                    />
                  </label>
                ))}
              </div>
              <div className="tv1-actions">
                <button type="submit" disabled={busy}>
                  Lưu hồ sơ
                </button>
              </div>
            </form>
          </section>
          <section className="tv1-card">
            <h2 className="tv1-profile-section-title"><span><MapPin size={20} aria-hidden="true" /></span>Địa chỉ giao hàng</h2>
            {!addresses.length && (
              <p>Chưa có địa chỉ. Thêm địa chỉ đầu tiên bên dưới.</p>
            )}
            {addresses.map((a) => (
              <article className="tv1-address" key={a.id}>
                <strong>
                  {a.receiver_name} {a.is_default && "· Mặc định"}
                </strong>
                <p>
                  {a.phone} ·{" "}
                  {[a.line1, a.line2, a.ward, a.district, a.city]
                    .filter(Boolean)
                    .join(", ")}
                </p>
                <div className="tv1-actions">
                  <button
                    disabled={busy}
                    onClick={() => {
                      setEditing(a.id);
                      setAddress({
                        ...emptyAddress,
                        ...a,
                        line2: a.line2 || "",
                        ward: a.ward || "",
                        district: a.district || "",
                      });
                    }}
                  >
                    Sửa
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => {
                      if (window.confirm("Xóa địa chỉ này?"))
                        void action(async () => {
                          await api.delete("/auth/addresses/" + a.id);
                          await load();
                          setMessage("Đã xóa địa chỉ.");
                        });
                    }}
                  >
                    Xóa
                  </button>
                </div>
              </article>
            ))}
            <h3>{editing ? "Sửa địa chỉ" : "Thêm địa chỉ"}</h3>
            <form
              onInvalidCapture={(event) => setError(formValidationError(event))}
              onInput={clearFormValidationError}
              onSubmit={(e) => {
                e.preventDefault();
                void action(async () => {
                  if (editing)
                    await api.put("/auth/addresses/" + editing, address);
                  else await api.post("/auth/addresses", address);
                  setAddress(emptyAddress);
                  setEditing(null);
                  await load();
                  setMessage("Đã lưu địa chỉ.");
                });
              }}
            >
              <div className="tv1-form">
                {(
                  [
                    ["receiver_name", "Người nhận"],
                    ["phone", "Số điện thoại"],
                    ["line1", "Số nhà, đường"],
                    ["line2", "Địa chỉ bổ sung"],
                    ["ward", "Phường/xã"],
                    ["district", "Quận/huyện"],
                    ["city", "Tỉnh/thành phố"],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key}>
                    {label}
                    <input
                      value={address[key]}
                      required={[
                        "receiver_name",
                        "phone",
                        "line1",
                        "city",
                      ].includes(key)}
                      maxLength={
                        key === "line1" || key === "line2"
                          ? 255
                          : key === "phone"
                            ? 20
                            : 100
                      }
                      onChange={(e) =>
                        setAddress({ ...address, [key]: e.target.value })
                      }
                    />
                  </label>
                ))}
                <label className="tv1-check">
                  <input
                    type="checkbox"
                    checked={address.is_default}
                    onChange={(e) =>
                      setAddress({ ...address, is_default: e.target.checked })
                    }
                  />
                  Đặt làm mặc định
                </label>
              </div>
              <div className="tv1-actions">
                <button type="submit" disabled={busy}>
                  Lưu địa chỉ
                </button>
                {editing && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(null);
                      setAddress(emptyAddress);
                    }}
                  >
                    Hủy sửa
                  </button>
                )}
              </div>
            </form>
          </section>
          <section className="tv1-card">
            <h2 className="tv1-profile-section-title"><span><LockKeyhole size={20} aria-hidden="true" /></span>Đổi mật khẩu</h2>
            <p>Sau khi đổi, bạn cần đăng nhập lại trên các thiết bị.</p>
            <p>{PASSWORD_REQUIREMENTS}</p>
            <form
              onInvalidCapture={(event) => setError(formValidationError(event))}
              onInput={clearFormValidationError}
              onSubmit={(e) => {
                e.preventDefault();
                void action(async () => {
                  const validationError = passwordConfirmationError(password.password, password.password_confirmation);
                  if (validationError) {
                    setError(validationError);
                    return;
                  }
                  await api.put("/auth/password", password);
                  logout();
                  nav("/login?password_changed=1");
                });
              }}
            >
              <div className="tv1-form">
                {(
                  [
                    ["current_password", "Mật khẩu hiện tại"],
                    ["password", "Mật khẩu mới"],
                    ["password_confirmation", "Xác nhận mật khẩu mới"],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key}>
                    {label}
                    <input
                      type="password"
                      autoComplete={
                        key === "current_password"
                          ? "current-password"
                          : "new-password"
                      }
                      value={password[key]}
                      required
                      minLength={key === "current_password" ? undefined : 8}
                      maxLength={128}
                      onChange={(e) =>
                        setPassword({ ...password, [key]: e.target.value })
                      }
                    />
                  </label>
                ))}
              </div>
              <div className="tv1-actions">
                <button type="submit" disabled={busy}>
                  Đổi mật khẩu
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void action(async () => {
                      await api.post("/auth/logout-all");
                      logout();
                      nav("/login");
                    })
                  }
                >
                  Đăng xuất tất cả thiết bị
                </button>
              </div>
            </form>
          </section>
          <section className="tv1-card">
            <h2 className="tv1-profile-section-title"><span><Link2 size={20} aria-hidden="true" /></span>Liên kết đăng nhập</h2>
            <p>
              Chỉ tài khoản bạn chủ động liên kết mới được dùng để đăng nhập vào
              hồ sơ này.
            </p>
            <div className="tv1-actions">
              {["google", "facebook"].map((p) => (
                <button
                  key={p}
                  disabled={busy || !providers[p] || linked.includes(p)}
                  onClick={() =>
                    void action(async () => {
                      const r = await api.post("/auth/social/" + p + "/link");
                      window.location.assign(r.data.data.url);
                    })
                  }
                >
                  {linked.includes(p)
                    ? "Đã liên kết "
                    : providers[p]
                      ? "Liên kết "
                      : "Chưa khả dụng "}
                  {p === "google" ? "Google" : "Facebook"}
                </button>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
    </div>
  );
}
