import { useEffect, useState } from "react";
import { api } from "../../../services/api";
import { authError } from "../../authentication/services/errors";

type Permission = { name: string; display_name: string; group: string };
export function EmployeePermissions({ id, name, onClose }: { id: number; name: string; onClose: () => void }) {
  const [catalog, setCatalog] = useState<Permission[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  useEffect(() => {
    let current = true;
    Promise.all([api.get("/admin/permissions"), api.get(`/admin/users/${id}/permissions`)])
      .then(([list, detail]) => {
        if (!current) return;
        setCatalog(list.data.data);
        setSelected(detail.data.data.assigned_permissions ?? detail.data.data.permissions);
      }).catch(e => { if (current) setError(authError(e)); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [id]);
  return <section className="tv1-card" aria-label="Phân quyền nhân viên">
    <h3>Phân quyền · {name}</h3>
    <p>Chọn các nghiệp vụ nhân viên được phép sử dụng. Bỏ hết lựa chọn để thu hồi mọi quyền nghiệp vụ. Thay đổi quyền sẽ yêu cầu nhân viên đăng nhập lại.</p>
    <p className="tv1-note">Quyền quản lý tài khoản luôn được giữ riêng cho Quản trị viên.</p>
    {loading ? <p role="status">Đang tải quyền...</p> : <form onSubmit={async e => {
      e.preventDefault(); setBusy(true); setError(""); setMessage("");
      try { const r = await api.put(`/admin/users/${id}/permissions`, { permissions: selected }); setMessage(r.data.message); }
      catch (e) { setError(authError(e)); }
      finally { setBusy(false); }
    }}>
      <fieldset disabled={busy || !!error && !catalog.length} className="tv1-permission-options"><legend>Quyền nghiệp vụ</legend>
        {catalog.map(p => <label className="tv1-check" key={p.name}><input type="checkbox" checked={selected.includes(p.name)} onChange={e => setSelected(s => e.target.checked ? [...s, p.name] : s.filter(n => n !== p.name))} />{p.display_name}</label>)}
      </fieldset>
      <div className="tv1-actions"><button type="submit" disabled={busy || !catalog.length}>{busy ? "Đang lưu..." : "Lưu quyền"}</button><button type="button" disabled={busy} onClick={onClose}>Đóng</button></div>
    </form>}
    {error && <p role="alert" className="tv1-note tv1-error">{error}</p>}
    {message && <p role="status" className="tv1-note">{message}</p>}
    {loading && <button type="button" onClick={onClose}>Đóng</button>}
  </section>;
}
