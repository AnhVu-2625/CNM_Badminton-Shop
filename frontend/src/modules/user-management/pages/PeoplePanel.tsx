import { useCallback, useEffect, useState } from "react";
import { Plus, RotateCw, History, ShieldCheck, Pencil, LockKeyhole, LockKeyholeOpen, Trash2 } from "lucide-react";
import { api } from "../../../services/api";
import { demoMode } from "../../../services/demo";
import { useAuth } from "../../../shared/auth/AuthProvider";
import { authError } from "../../authentication/services/errors";
import { PASSWORD_REQUIREMENTS, passwordConfirmationError, formValidationError, clearFormValidationError } from "../../authentication/services/validation";
import { EmployeePermissions } from "../components/EmployeePermissions";
import { PurchaseHistory } from "../components/PurchaseHistory";
import { DemoPeoplePanel } from "./DemoPeoplePanel";
import "../../authentication/authentication.css";
type Person = {
  id: number;
  name: string;
  email: string;
  username: string | null;
  phone: string | null;
  status: string;
  roles: (string | { name: string })[];
};
const empty = {
  name: "",
  email: "",
  username: "",
  phone: "",
  password: "",
  password_confirmation: "",
  role: "CUSTOMER",
  status: "active",
};
const roles: Record<string, string> = {
  ADMIN: "Quản trị viên",
  EMPLOYEE: "Nhân viên",
  CUSTOMER: "Khách hàng",
};
function roleOf(person: Person) {
  const r = person.roles?.[0];
  return typeof r === "string" ? r : r?.name || "CUSTOMER";
}
export function PeoplePanel() {
  return demoMode ? <DemoPeoplePanel /> : <UsersApiPanel />;
}
function UsersApiPanel() {
  const { user, logout } = useAuth();
  const admin = !!user?.roles.includes("ADMIN");
  const [items, setItems] = useState<Person[]>([]);
  const [q, setQ] = useState("");
  const [role, setRole] = useState("");
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [editing, setEditing] = useState<number | null>(null);
  const [form, setForm] = useState(empty);
  const [open, setOpen] = useState(false);
  const [detail, setDetail] = useState<{ person: Person; kind: "permissions" | "history" } | null>(null);
  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const r = await api.get(admin ? "/admin/users" : "/admin/customers", {
        params: { q, role: role || undefined, page },
      });
      setItems(r.data.data);
      setTotal(r.data.total);
      setLastPage(r.data.last_page);
    } catch (e) {
      setError(authError(e));
    } finally {
      setLoading(false);
    }
  }, [admin, q, role, page]);
  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 250);
    return () => window.clearTimeout(timer);
  }, [load]);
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
  function edit(p: Person) {
    setEditing(p.id);
    setForm({
      ...empty,
      name: p.name,
      email: p.email,
      username: p.username || "",
      phone: p.phone || "",
      status: p.status,
      role: roleOf(p),
    });
    setOpen(true);
    setMessage("");
  }
  return (
    <section className="tv1-card people-panel">
      <h2>{admin ? "Quản lý người dùng" : "Tra cứu khách hàng"}</h2>
      <div className="tv1-toolbar">
        <input
          aria-label="Tìm người dùng"
          placeholder="Tên, email, username hoặc điện thoại"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
        />
        {admin && (
          <select
            aria-label="Lọc vai trò"
            value={role}
            onChange={(e) => {
              setRole(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Tất cả vai trò</option>
            {Object.entries(roles).map(([r, label]) => (
              <option key={r} value={r}>
                {label}
              </option>
            ))}
          </select>
        )}
        <span>{total} tài khoản</span>
      </div>
      <div className="tv1-actions">
        {admin && (
          <button
            onClick={() => {
              setEditing(null);
              setForm(empty);
              setOpen(true);
            }}
          >
            <Plus size={16} aria-hidden="true" /> Thêm tài khoản
          </button>
        )}
        <button disabled={loading || busy} onClick={() => void load()}>
          <RotateCw size={15} aria-hidden="true" /> Tải lại
        </button>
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
      {detail && admin && (detail.kind === "permissions" ? <EmployeePermissions key={detail.person.id} id={detail.person.id} name={detail.person.name} onClose={() => setDetail(null)} /> : <PurchaseHistory key={detail.person.id} id={detail.person.id} name={detail.person.name} onClose={() => setDetail(null)} />)}
      {open && admin && (
        <form
          onInvalidCapture={(event) => setError(formValidationError(event))}
          onInput={clearFormValidationError}
          className="tv1-card"
          aria-label={editing ? "Sửa tài khoản" : "Thêm tài khoản"}
          onSubmit={(e) => {
            e.preventDefault();
            void action(async () => {
              if (!editing || form.password || form.password_confirmation) {
                const validationError = passwordConfirmationError(form.password, form.password_confirmation);
                if (validationError) {
                  setError(validationError);
                  return;
                }
              }
              const payload: Record<string, unknown> = { ...form };
              if (!form.password) {
                delete payload.password;
                delete payload.password_confirmation;
              }
              if (editing) await api.put("/admin/users/" + editing, payload);
              else await api.post("/admin/users", payload);
              setOpen(false);
              setMessage(
                "Đã lưu tài khoản. Phiên bị ảnh hưởng sẽ cần đăng nhập lại.",
              );
              if (editing === user?.id) {
                logout();
                return;
              }
              await load();
            });
          }}
        >
          <h3>{editing ? "Sửa tài khoản" : "Thêm tài khoản"}</h3>
          <p>{PASSWORD_REQUIREMENTS}</p>
          <div className="tv1-form">
            {(
              [
                ["name", "Họ tên"],
                ["email", "Email"],
                ["username", "Username"],
                ["phone", "Điện thoại"],
                [
                  "password",
                  editing
                    ? "Mật khẩu mới (bỏ trống để giữ nguyên)"
                    : "Mật khẩu",
                ],
                ["password_confirmation", "Nhập lại mật khẩu"],
              ] as const
            ).map(([key, label]) => (
              <label key={key}>
                {label}
                <input
                  type={
                    key.includes("password")
                      ? "password"
                      : key === "email"
                        ? "email"
                        : "text"
                  }
                  autoComplete={
                    key.includes("password") ? "new-password" : "off"
                  }
                  value={form[key]}
                  required={
                    ["name", "email"].includes(key) ||
                    (key.includes("password") && (!editing || !!form.password || !!form.password_confirmation))
                  }
                  minLength={key.includes("password") ? 8 : undefined}
                  maxLength={
                    key.includes("password")
                      ? 128
                      : key === "phone"
                        ? 20
                        : key === "username"
                          ? 60
                          : 120
                  }
                  onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                />
              </label>
            ))}
            <label>
              Vai trò
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
              >
                {Object.entries(roles).map(([r, label]) => (
                  <option key={r} value={r}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Trạng thái
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
              >
                <option value="active">Hoạt động</option>
                <option value="locked">Đã khóa</option>
              </select>
            </label>
          </div>
          <div className="tv1-actions">
            <button type="submit" disabled={busy}>
              Lưu tài khoản
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setOpen(false)}
            >
              Hủy
            </button>
          </div>
        </form>
      )}
      {loading ? (
        <p role="status">Đang tải người dùng...</p>
      ) : !items.length ? (
        <p>Không tìm thấy tài khoản phù hợp.</p>
      ) : (
        <div
          className="tv1-table"
          role="region"
          aria-label="Danh sách tài khoản"
          tabIndex={0}
        >
          <table>
            <thead>
              <tr>
                <th>Người dùng</th>
                <th>Liên hệ</th>
                <th>Vai trò</th>
                <th>Trạng thái</th>
                {admin && <th>Thao tác</th>}
              </tr>
            </thead>
            <tbody>
              {items.map((p) => (
                <tr key={p.id}>
                  <td>
                    <strong>{p.name}</strong>
                    <small>
                      {p.username || "Chưa có username"}
                      {p.id === user?.id ? " · Bạn" : ""}
                    </small>
                  </td>
                  <td>
                    {p.email}
                    <small>{p.phone}</small>
                  </td>
                  <td><span className={`people-role people-role--${roleOf(p).toLowerCase()}`}>{roles[roleOf(p)]}</span></td>
                  <td><span className={`people-status ${p.status === "active" ? "is-active" : "is-locked"}`}>{p.status === "active" ? "Hoạt động" : "Đã khóa"}</span></td>
                  {admin && (
                    <td>
                      <div className="tv1-actions">
                        {roleOf(p) === "CUSTOMER" && <button className="people-action people-action--history" disabled={busy} onClick={() => { setOpen(false); setDetail({ person: p, kind: "history" }); }}><History size={14} aria-hidden="true" />Lịch sử mua</button>}
                        {roleOf(p) === "EMPLOYEE" && <button className="people-action people-action--history" disabled={busy} onClick={() => { setOpen(false); setDetail({ person: p, kind: "permissions" }); }}><ShieldCheck size={14} aria-hidden="true" />Phân quyền</button>}
                        <button className="people-action people-action--edit" disabled={busy} onClick={() => { setDetail(null); edit(p); }}>
                          <Pencil size={14} aria-hidden="true" />Sửa
                        </button>
                        <button
                          className={`people-action ${p.status === "active" ? "people-action--lock" : "people-action--unlock"}`}
                          disabled={busy}
                          onClick={() =>
                            void action(async () => {
                              await api.put("/admin/users/" + p.id, {
                                status:
                                  p.status === "active" ? "locked" : "active",
                              });
                              if (p.id === user?.id) {
                                logout();
                                return;
                              }
                              await load();
                              setMessage("Đã cập nhật trạng thái tài khoản.");
                            })
                          }
                        >
                          {p.status === "active" ? <LockKeyhole size={14} aria-hidden="true" /> : <LockKeyholeOpen size={14} aria-hidden="true" />}
                          {p.status === "active" ? "Khóa" : "Mở khóa"}
                        </button>
                        <button
                          className="people-action people-action--delete"
                          disabled={busy}
                          onClick={() => {
                            if (window.confirm("Xóa tài khoản " + p.name + "?"))
                              void action(async () => {
                                await api.delete("/admin/users/" + p.id);
                                if (p.id === user?.id) {
                                  logout();
                                  return;
                                }
                                await load();
                                setMessage("Đã xóa tài khoản.");
                              });
                          }}
                        >
                          <Trash2 size={14} aria-hidden="true" />Xóa
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="tv1-actions">
        <button
          disabled={page <= 1 || loading}
          onClick={() => setPage((p) => p - 1)}
        >
          Trang trước
        </button>
        <span>
          Trang {page}/{lastPage}
        </span>
        <button
          disabled={page >= lastPage || loading}
          onClick={() => setPage((p) => p + 1)}
        >
          Trang sau
        </button>
      </div>
    </section>
  );
}
