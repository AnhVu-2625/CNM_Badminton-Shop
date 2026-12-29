import { useEffect, useState } from "react";
import { api } from "../../../services/api";
import { AdminPage, ExportButton, ListState, Pills, SearchBox, Stats, Tag, Thumb } from "../../../shared/admin/AdminKit";
import { problemOf } from "../../../shared/admin/adminLogic";
import alertIcon from "../../../shared/admin/icons/alert-red.svg";
import checkIcon from "../../../shared/admin/icons/check-green.svg";
import checkWhiteIcon from "../../../shared/admin/icons/check-white.svg";
import chevronIcon from "../../../shared/admin/icons/chevron.svg";
import clockIcon from "../../../shared/admin/icons/clock-amber.svg";
import editBlueIcon from "../../../shared/admin/icons/edit-blue.svg";
import editIcon from "../../../shared/admin/icons/edit-dark.svg";
import listIcon from "../../../shared/admin/icons/list-teal.svg";
import { saveCsv, useAdminList } from "../../../shared/admin/useAdminList";
import { useLookups } from "../../../shared/admin/useLookups";
import { useAuth } from "../../../shared/auth/AuthProvider";
import { money } from "../../../shared/ui/format";
import { dateTime } from "../../orders/services/orderLogic";
import "../approvals.css";
import { changesOf, HISTORY, requestCode, STATUS, TYPE_LABELS } from "../services/approvalLogic";

type Brief = { name: string; sku: string; thumbnail?: string | null; base_price?: number | string; category?: { name: string; slug: string } | null };
type Request = {
  id: number; type: string; status: string; reason: string | null; submitted_at: string; submitted_by: number;
  product: Brief | null; old_data: (Record<string, unknown> & Partial<Brief>) | null; proposed_data: (Record<string, unknown> & Partial<Brief>) | null;
  submitter: { name: string } | null; reviewer: { name: string } | null; reviewed_at: string | null;
  histories?: { id: number; action: string; note: string | null; created_at: string; actor: { name: string } | null }[];
};
/** A new product exists only in the request; a deleted one only in the copy taken when it was sent. */
const briefOf = (request: Request): Brief => {
  const source = request.product ?? request.old_data ?? request.proposed_data ?? {};
  return { name: "Sản phẩm", sku: "", ...source } as Brief;
};

export function AdminApprovals() {
  const list = useAdminList<Request>("/admin/product-approvals", "status=pending&per_page=10");
  const { params, filter, result, search, setSearch } = list;
  const [picked, setPicked] = useState<number | null>(null);
  const [notice, setNotice] = useState("");
  const status = params.get("status") || "pending";
  const counts = result?.counts ?? {};
  const rows = result?.data ?? [];
  const selected = rows.find((row) => row.id === picked) ?? rows[0];

  const save = async () => saveCsv("lich-su-duyet", [
    ["Mã yêu cầu", "Loại", "Sản phẩm", "Mã SKU", "Người gửi", "Gửi lúc", "Trạng thái", "Người duyệt", "Duyệt lúc", "Lý do"],
    ...(await list.all({ status: "all" })).map((r) => [requestCode(r.id), TYPE_LABELS[r.type], briefOf(r).name, briefOf(r).sku, r.submitter?.name, dateTime(r.submitted_at), STATUS[r.status]?.label, r.reviewer?.name, r.reviewed_at && dateTime(r.reviewed_at), r.reason]),
  ]);

  return (
    <AdminPage title="Duyệt sản phẩm" actions={<ExportButton label="Xuất lịch sử" run={save} />}>
      <Stats items={[
        { label: "Chờ duyệt", value: result?.summary.pending, unit: "yêu cầu", icon: clockIcon, tone: "amber" },
        { label: "Gửi hôm nay", value: result?.summary.today, unit: "yêu cầu", icon: editBlueIcon, tone: "blue" },
        { label: "Từ chối", value: result?.summary.rejected, unit: "yêu cầu", icon: alertIcon, tone: "red" },
        { label: "Đã duyệt tuần này", value: result?.summary.approved_week, unit: "yêu cầu", icon: checkIcon, tone: "green" },
      ]} />
      {notice && <p className="ak-ok" role="status">{notice}</p>}
      <div className="pa-layout">
        <section className="ak-card" aria-label="Hàng đợi duyệt">
          <div className="ak-title">
            <h2>Hàng đợi duyệt</h2>
            <p>Chọn một yêu cầu để xem nội dung thay đổi.</p>
            <Pills label="Lọc theo trạng thái" value={status} onChange={(id) => filter({ status: id === "pending" ? "" : id })} items={[
              ...["pending", "rejected", "approved"].map((id) => ({ id, label: STATUS[id].label, count: counts[id] ?? 0 })), { id: "all", label: "Tất cả" },
            ]} />
          </div>
          <div className="ak-tools"><SearchBox value={search} onChange={setSearch} placeholder="Tìm sản phẩm hoặc mã yêu cầu…" /></div>
          <ListState list={list} unit="yêu cầu" empty={status === "pending" ? "Không còn yêu cầu nào chờ duyệt." : "Chưa có yêu cầu nào."}>
            <ul className="pa-queue">
              {rows.map((row) => {
                const product = briefOf(row);
                return (
                  <li key={row.id}>
                    <button type="button" aria-pressed={row.id === selected?.id} onClick={() => setPicked(row.id)}>
                      <Thumb product={product} />
                      <span><strong>{product.name}</strong><small>{TYPE_LABELS[row.type] ?? row.type} · {row.submitter?.name}</small></span>
                      <span><b className="ak-code">{requestCode(row.id)}</b><small>{dateTime(row.submitted_at)}</small></span>
                      <img src={chevronIcon} alt="" />
                    </button>
                  </li>
                );
              })}
            </ul>
          </ListState>
        </section>
        {selected && !list.problem && <Detail key={`${selected.id}-${selected.status}`} request={selected} onDone={(message) => { setNotice(message); setPicked(null); void list.load(); }} />}
      </div>
    </AdminPage>
  );
}

function Detail({ request, onDone }: { request: Request; onDone: (message: string) => void }) {
  const { user } = useAuth();
  const isAdmin = !!user?.roles.includes("ADMIN");
  const lookups = useLookups();
  const [histories, setHistories] = useState<Request["histories"]>([]);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let current = true;
    api.get<{ data: Request }>(`/admin/product-approvals/${request.id}`).then(({ data }) => { if (current) setHistories(data.data.histories); }).catch(() => undefined);
    return () => { current = false; };
  }, [request.id]);

  const product = briefOf(request);
  const category = product.category?.name ?? lookups.categories.find((c) => c.id === Number(request.proposed_data?.category_id))?.name;
  const changes = request.type === "delete" ? [] : changesOf(request.old_data, request.proposed_data, lookups);
  const act = async (action: "approve" | "reject" | "cancel") => {
    if (action === "reject" && !reason.trim()) return setProblem("Nhập lý do để người gửi biết cần sửa gì.");
    setBusy(true);
    setProblem("");
    try {
      const { data } = await api.post<{ message: string }>(`/admin/product-approvals/${request.id}/${action}`, action === "reject" ? { reason: reason.trim() } : {});
      onDone(data.message);
    } catch (e) {
      setProblem(problemOf(e));
      setBusy(false);
    }
  };

  return (
    <section className="ak-card pa-detail" aria-label={`Yêu cầu ${requestCode(request.id)}`}>
      <header className="ak-title">
        <p><span className="ak-code">{requestCode(request.id)}</span><Tag tone={STATUS[request.status]?.tone ?? "grey"}>{STATUS[request.status]?.label ?? request.status}</Tag></p>
        <h2>Chi tiết yêu cầu duyệt</h2>
        <p>{request.submitter?.name} gửi lúc {dateTime(request.submitted_at)} · {TYPE_LABELS[request.type] ?? request.type}</p>
      </header>
      <div className="pa-content">
        <div className="pa-product">
          <Thumb product={product} />
          <span><strong>{product.name}</strong><small>{[product.sku, category].filter(Boolean).join(" · ")}</small>{product.base_price !== undefined && <b>{money(Number(product.base_price))}</b>}</span>
        </div>
        {request.type === "delete" ? <p>Người gửi đề nghị ngừng bán và xóa sản phẩm này khỏi cửa hàng.</p> : (
          <>
            <h3>{request.type === "create" ? "Thông tin sản phẩm mới" : "Nội dung thay đổi"}</h3>
            {changes.length === 0 && <p>Không có thông tin nào khác với hiện tại.</p>}
            <dl className="pa-changes">
              {changes.map((change) => (
                <div key={change.label}><dt>{change.label}</dt><dd>{request.type === "update" && <><span>{change.before || "Chưa ghi"}</span><img src={chevronIcon} alt="đổi thành" /></>}<strong>{change.after || "Để trống"}</strong></dd></div>
              ))}
            </dl>
          </>
        )}
        {request.status === "pending" && isAdmin && <p className="pa-hint"><img src={listIcon} alt="" />Đối chiếu thông tin với ảnh và SKU trước khi duyệt. Thay đổi hiển thị trên cửa hàng ngay sau khi duyệt.</p>}
        {!!histories?.length && (
          <>
            <h3>Lịch sử</h3>
            <ul className="pa-history">{histories.map((entry) => <li key={entry.id}><strong>{HISTORY[entry.action] ?? entry.action}</strong> {entry.actor?.name} · {dateTime(entry.created_at)}{entry.note && <small>{entry.note}</small>}</li>)}</ul>
          </>
        )}
        {rejecting && <label className="pa-reason">Cần sửa gì?<textarea autoFocus rows={3} maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} /></label>}
        {problem && <p className="ak-alert" role="alert">{problem}</p>}
      </div>
      {request.status === "pending" && (
        <footer>
          {isAdmin ? (rejecting ? (
            <>
              <button type="button" className="ak-button" disabled={busy} onClick={() => { setRejecting(false); setProblem(""); }}>Quay lại</button>
              <button type="button" className="ak-button is-primary" disabled={busy} onClick={() => act("reject")}>Từ chối yêu cầu</button>
            </>
          ) : (
            <>
              <button type="button" className="ak-button" disabled={busy} onClick={() => setRejecting(true)}><img src={editIcon} alt="" />Từ chối, yêu cầu sửa</button>
              <button type="button" className="ak-button is-primary" disabled={busy} onClick={() => act("approve")}><img src={checkWhiteIcon} alt="" />{busy ? "Đang duyệt…" : "Duyệt yêu cầu"}</button>
            </>
          )) : request.submitted_by === user?.id && <button type="button" className="ak-button" disabled={busy} onClick={() => act("cancel")}>Hủy yêu cầu</button>}
        </footer>
      )}
    </section>
  );
}
