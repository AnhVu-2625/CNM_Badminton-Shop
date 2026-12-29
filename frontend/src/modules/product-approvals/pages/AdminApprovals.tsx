import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../../services/api";
import { useAuth } from "../../../shared/auth/AuthProvider";
import { AdminPage, Dialog, SearchBox, Tag } from "../../../shared/admin/AdminKit";
import { money } from "../../../shared/ui/format";
import "../approvals.css";

type Row = {
  id: number; type: string; status: string; reason?: string | null; submitted_at: string;
  old_data?: Record<string, unknown> | null; proposed_data: Record<string, unknown>;
  product?: { name: string; sku: string } | null;
  submitter?: { id: number; name: string }; reviewer?: { name: string };
  histories?: { id: number; action: string; note?: string | null; created_at: string; actor?: { name: string } }[];
};
type Page = { data: Row[]; current_page: number; last_page: number; total: number; summary?: { pending: number } };
const STATUS: Record<string, string> = { pending: "Chờ duyệt", approved: "Đã duyệt", rejected: "Từ chối", cancelled: "Đã hủy" };
const TYPE: Record<string, string> = { create: "Thêm mới", update: "Chỉnh sửa", delete: "Ngừng kinh doanh" };
const FIELDS: Record<string, string> = { name: "Tên sản phẩm", sku: "SKU", slug: "Đường dẫn", category_id: "Danh mục", brand_id: "Thương hiệu", base_price: "Giá niêm yết", status: "Trạng thái", short_description: "Mô tả ngắn", description: "Mô tả", is_featured: "Nổi bật", thumbnail: "Ảnh đại diện", specs: "Thông số", variants: "Phiên bản", images: "Hình ảnh" };
const errorText = (error: unknown) => (error as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } })?.response?.data?.message || "Không thực hiện được. Vui lòng thử lại.";
function show(value: unknown, field: string): string {
  if (value === null || value === undefined || value === "") return "—";
  if (field === "base_price") return money(Number(value));
  if (typeof value === "boolean") return value ? "Có" : "Không";
  if (Array.isArray(value)) return value.map((item) => typeof item === "object" && item ? [item.sku, item.name, item.price != null ? money(Number(item.price)) : null, item.path].filter(Boolean).join(" · ") : String(item)).join("\n") || "—";
  if (typeof value === "object") return Object.entries(value).map(([key, item]) => `${key}: ${String(item)}`).join("\n");
  return String(value);
}

export function AdminApprovals() {
  const { user } = useAuth();
  const isAdmin = !!user?.roles.includes("ADMIN");
  const [result, setResult] = useState<Page>();
  const [status, setStatus] = useState("");
  const [type, setType] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [selected, setSelected] = useState<Row>();
  const [busy, setBusy] = useState(false);
  const [detailBusy, setDetailBusy] = useState<number>();
  const [note, setNote] = useState("");
  const [detailError, setDetailError] = useState("");
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setError(""); setResult(undefined);
    const timer = setTimeout(() => {
      api.get<Page>("/admin/product-approvals", { params: { status, type, q, page, per_page: 15 }, signal: controller.signal })
        .then(({ data }) => setResult(data))
        .catch((err) => { if (!controller.signal.aborted) setError(errorText(err)); });
    }, 200);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [status, type, q, page, revision]);
  const reload = () => setRevision((value) => value + 1);
  const close = useCallback(() => { if (!busy) { setSelected(undefined); setDetailError(""); } }, [busy]);
  async function open(row: Row) {
    setDetailBusy(row.id); setError(""); setDetailError(""); setNote("");
    try { setSelected((await api.get<{ data: Row }>(`/admin/product-approvals/${row.id}`)).data.data); }
    catch (err) { setError(errorText(err)); }
    finally { setDetailBusy(undefined); }
  }
  async function act(action: "approve" | "reject" | "cancel") {
    if (!selected || busy) return;
    if (action === "reject" && !note.trim()) { setDetailError("Nhập lý do từ chối để người gửi biết cần sửa gì."); return; }
    setBusy(true); setDetailError("");
    try {
      const response = await api.post<{ message: string }>(`/admin/product-approvals/${selected.id}/${action}`, action === "reject" ? { reason: note.trim() } : { note: note.trim() || null });
      setMessage(response.data.message); setSelected(undefined); reload();
    } catch (err) { setDetailError(errorText(err)); }
    finally { setBusy(false); }
  }
  return <AdminPage title="Duyệt yêu cầu sản phẩm" actions={<Link className="ak-button is-primary" to="/admin/products">{isAdmin ? "Quản lý sản phẩm" : "Đề xuất sản phẩm"}</Link>}>
    <p className="pa-intro">{isAdmin ? "Xem nội dung trước–sau trước khi quyết định." : "Theo dõi các đề xuất của bạn và phản hồi từ Admin."} Duyệt sản phẩm không làm tăng tồn kho.</p>
    {message && <p className="pa-success" role="status">{message}</p>}
    <div className="pa-filters">
      <SearchBox value={q} onChange={(value) => { setQ(value); setPage(1); }} placeholder="Tìm tên sản phẩm hoặc SKU" />
      <select aria-label="Lọc trạng thái" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}><option value="">Tất cả trạng thái</option>{Object.entries(STATUS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select>
      <select aria-label="Lọc loại đề xuất" value={type} onChange={(e) => { setType(e.target.value); setPage(1); }}><option value="">Tất cả loại</option>{Object.entries(TYPE).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select>
      {result && <span>{result.total} yêu cầu · {result.summary?.pending ?? 0} chờ duyệt</span>}
    </div>
    {error && <p className="ak-alert" role="alert">{error} <button type="button" onClick={reload}>Thử lại</button></p>}
    {!result && !error && <p role="status">Đang tải yêu cầu…</p>}
    {result && <div className="pa-list card"><div className="pa-table"><table className="table"><thead><tr><th>Yêu cầu</th><th>Sản phẩm</th><th>Người gửi</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody>
      {result.data.map((row) => <tr key={row.id}><td>#{row.id}<small>{TYPE[row.type]}</small></td><td><strong>{String(row.proposed_data.name ?? row.product?.name ?? "Sản phẩm đã ẩn")}</strong><small>{String(row.proposed_data.sku ?? row.product?.sku ?? "")}</small></td><td>{row.submitter?.name}<small>{new Date(row.submitted_at).toLocaleString("vi-VN")}</small></td><td><Tag tone={row.status === "pending" ? "amber" : row.status === "approved" ? "green" : "grey"}>{STATUS[row.status]}</Tag></td><td><button type="button" className="ak-button" disabled={detailBusy !== undefined} onClick={() => void open(row)}>{detailBusy === row.id ? "Đang mở…" : "Xem chi tiết"}</button></td></tr>)}
      {!result.data.length && <tr><td colSpan={5}>Chưa có yêu cầu phù hợp bộ lọc.</td></tr>}
    </tbody></table></div><div className="pa-paging"><button className="ak-button" disabled={page <= 1} onClick={() => setPage(page - 1)}>Trang trước</button><span>Trang {result.current_page}/{result.last_page}</span><button className="ak-button" disabled={page >= result.last_page} onClick={() => setPage(page + 1)}>Trang sau</button></div></div>}
    {selected && <Dialog title={`Yêu cầu #${selected.id} · ${TYPE[selected.type]}`} onClose={close} wide>
      <div className="pa-detail"><p>Người gửi: <strong>{selected.submitter?.name}</strong> · {STATUS[selected.status]}</p>{selected.reason && <p>Lý do đề xuất: {selected.reason}</p>}
        <div className="pa-table"><table className="table pa-diff"><thead><tr><th>Nội dung</th><th>Trước đề xuất</th><th>Sau đề xuất</th></tr></thead><tbody>{Object.entries(FIELDS).filter(([field]) => field in selected.proposed_data).map(([field, label]) => <tr key={field}><th>{label}</th><td>{show(selected.old_data?.[field], field)}</td><td>{show(selected.proposed_data[field], field)}</td></tr>)}</tbody></table></div>
        {!!selected.histories?.length && <section><h3>Lịch sử xử lý</h3><ol>{selected.histories.map((history) => <li key={history.id}>{STATUS[history.action] ?? (history.action === "submitted" ? "Đã gửi" : history.action)} · {history.actor?.name} · {new Date(history.created_at).toLocaleString("vi-VN")}{history.note && <p>{history.note}</p>}</li>)}</ol></section>}
        {detailError && <p className="ak-alert" role="alert">{detailError}</p>}
        {selected.status === "pending" && isAdmin && <label className="pa-note">Ghi chú / lý do từ chối<textarea maxLength={1000} rows={3} value={note} onChange={(e) => setNote(e.target.value)} disabled={busy} /></label>}
        <div className="pa-actions"><button type="button" className="ak-button" onClick={close} disabled={busy}>Đóng</button>{selected.status === "pending" && (isAdmin ? <><button className="ak-button" disabled={busy} onClick={() => void act("reject")}>Từ chối</button><button className="ak-button is-primary" disabled={busy} onClick={() => void act("approve")}>{busy ? "Đang xử lý…" : "Duyệt yêu cầu"}</button></> : <button className="ak-button" disabled={busy} onClick={() => void act("cancel")}>{busy ? "Đang xử lý…" : "Hủy yêu cầu của tôi"}</button>)}</div>
      </div>
    </Dialog>}
  </AdminPage>;
}
