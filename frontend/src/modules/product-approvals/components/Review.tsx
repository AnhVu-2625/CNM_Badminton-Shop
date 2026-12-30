import { useState, useEffect, type ReactNode } from "react";
import { api } from "../../../services/api";
import { money } from "../../../shared/ui/format";
import {
  url,
  date,
  code,
  types,
  stages,
  events,
  message,
  statuses,
  type Approval,
  type Draft,
  type Variant,
} from "../services/approvals";
import { variantLabels } from "./ProposalForm";

function fields(d?: Draft) {
  const list = new Map<string, ReactNode>();
  if (!d) return list;
  list.set("Tên sản phẩm", d.name);
  list.set("SKU", d.sku);
  list.set("Danh mục", d.category_name || d.category_id);
  list.set("Thương hiệu", d.brand_name || d.brand_id);
  list.set("Giá bán", d.base_price ? money(Number(d.base_price)) : null);
  list.set("Trạng thái", statuses[d.status!] || d.status);
  list.set("Mô tả ngắn", d.short_description);
  list.set("Mô tả", d.description);
  list.set("Ảnh đại diện", d.thumbnail);
  d.images?.forEach((path, i) => list.set("Ảnh " + (i + 1), path));
  Object.entries(d.specs || {}).forEach(([key, value]) =>
    list.set("Thông số · " + key, String(value)),
  );
  d.variants?.forEach((v: Variant, i) => {
    const prefix = "Biến thể " + (i + 1) + " · ";
    for (const [key, label] of Object.entries(variantLabels)) {
      const value = v[key as keyof Variant];
      if (value != null && value !== "")
        list.set(
          prefix + label,
          key.includes("price") ? money(Number(value)) : String(value),
        );
    }
    list.set(prefix + "Trạng thái", v.is_active ? "Đang bán" : "Vô hiệu hóa");
  });
  return list;
}
function Comparison({ r }: { r: Approval }) {
  const before = fields(r.old_data),
    after = fields(r.proposed_data);
  return (
    <div className="m03-compare">
      <table className="table">
        <thead>
          <tr>
            <th>Thông tin</th>
            {r.old_data && <th>Trước khi gửi</th>}
            <th>Đề xuất</th>
          </tr>
        </thead>
        <tbody>
          {Array.from(new Set([...before.keys(), ...after.keys()])).map((k) => (
            <tr
              key={k}
              className={
                r.old_data && before.get(k) !== after.get(k) ? "m03-diff" : ""
              }
            >
              <th>{k}</th>
              {(r.old_data ? [before, after] : [after]).map((map, i) => {
                const v = map.get(k);
                return (
                  <td key={i}>
                    {k.startsWith("Ảnh") && typeof v === "string" && v ? (
                      <>
                        <img src={v} referrerPolicy="no-referrer" alt={k} />
                        <small>{v}</small>
                      </>
                    ) : (
                      (v ?? "—")
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
type Props = {
  id: number;
  admin: boolean;
  done: (s: string) => void;
  close: () => void;
  edit: (r: Approval) => void;
};
export function Review({ id, admin, done, close, edit }: Props) {
  const [r, set] = useState<Approval>(),
    [busy, wait] = useState(false),
    [note, input] = useState(""),
    [err, fail] = useState("");
  useEffect(() => {
    const c = new AbortController();
    api
      .get(url + "/" + id, { signal: c.signal })
      .then((res) => set(res.data.data))
      .catch((e) => {
        if (!c.signal.aborted) fail(message(e));
      });
    return () => c.abort();
  }, [id]);
  async function act(action: "reject" | "approve" | "cancel") {
    const label = { approve: "phê duyệt", reject: "từ chối", cancel: "hủy" }[
      action
    ];
    if (busy || !confirm("Xác nhận " + label + " yêu cầu " + code(id) + "?"))
      return;
    wait(true);
    fail("");
    try {
      const res = await api.post(
        url + "/" + id + "/" + action,
        action === "reject" ? { reason: note } : { note },
      );
      done(res.data.message);
    } catch (e) {
      fail(message(e));
      wait(false);
    }
  }
  return (
    <article className="card m03-box">
      <div className="m03-bar">
        <button className="btn-outline" disabled={busy} onClick={close}>
          ← Danh sách
        </button>
        <h2>
          {code(id)} {r && "· " + types[r.type]}
        </h2>
        {r && (
          <span className={"m03-state " + r.status}>{stages[r.status]}</span>
        )}
      </div>
      {!r && !err && "Đang tải chi tiết…"}
      {r && (
        <>
          <p>
            {r.submitter?.name} · {date(r.submitted_at)}
          </p>
          <p>
            <strong>Lý do đề xuất</strong> · {r.reason}
          </p>
          {r.feedback?.note && <p>Phản hồi của Admin · {r.feedback.note}</p>}
          {r.old_data && <small>Các dòng tô vàng là thông tin thay đổi.</small>}
          <Comparison r={r} />
          <h3>Lịch sử xử lý</h3>
          {r.histories?.map((h) => (
            <section key={h.id}>
              <strong>
                {events[h.action]} · {h.actor?.name}
              </strong>{" "}
              · {date(h.created_at)}
              {h.note && <p>{h.note}</p>}
            </section>
          ))}
          {r.status === "pending" &&
            (admin ? (
              <>
                <label>
                  Ghi chú hoặc lý do từ chối
                  <textarea
                    className="input"
                    rows={3}
                    maxLength={1000}
                    placeholder="Bắt buộc khi từ chối"
                    value={note}
                    onChange={(e) => input(e.target.value)}
                  />
                </label>
                <div className="m03-bar">
                  <button
                    className="btn-primary"
                    disabled={busy}
                    onClick={() => act("approve")}
                  >
                    Phê duyệt
                  </button>
                  <button
                    className="btn-outline"
                    disabled={busy || !note.trim()}
                    onClick={() => act("reject")}
                  >
                    Từ chối
                  </button>
                </div>
              </>
            ) : (
              <button
                className="btn-outline"
                disabled={busy}
                onClick={() => act("cancel")}
              >
                Hủy yêu cầu
              </button>
            ))}
          {!admin && r.status === "rejected" && (
            <button className="btn-primary" onClick={() => edit(r)}>
              Chỉnh sửa và gửi lại
            </button>
          )}
        </>
      )}
      {busy && <p role="status">Đang xử lý…</p>}
      {err && <p role="alert">{err}</p>}
    </article>
  );
}
