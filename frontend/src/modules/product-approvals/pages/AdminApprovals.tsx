import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../../shared/auth/AuthProvider";
import { api } from "../../../services/api";
import {
  url,
  types,
  stages,
  code,
  date,
  message,
  type Approval,
  type Choice,
} from "../services/approvals";
import { Review } from "../components/Review";
import { ProposalForm } from "../components/ProposalForm";
import "../approval.css";
export function AdminApprovals() {
  const admin = !!useAuth().user?.roles.includes("ADMIN");
  const [filter, filters] = useState({
    q: "",
    status: "",
    type: "",
    submitted_by: "",
    page: 1,
  });
  const [rows, setRows] = useState<Approval[]>([]),
    [people, setPeople] = useState<Choice[]>([]);
  const [last, setLast] = useState(1),
    [loading, load] = useState(true),
    [error, fail] = useState(""),
    [notice, notify] = useState("");
  const [id, select] = useState<number>(),
    [retry, edit] = useState<Approval>();
  function done(s: string) {
    notify(s);
    edit(undefined);
    select(undefined);
    filters({ ...filter, page: 1 });
  }
  useEffect(() => {
    if (id) return;
    const c = new AbortController();
    load(true);
    fail("");
    const refresh = () =>
      api
        .get(url, { params: filter, signal: c.signal })
        .then(({ data }) => {
          setRows(data.data);
          setLast(data.last_page);
          setPeople(data.submitters || []);
        })
        .catch((e) => {
          if (!c.signal.aborted) fail(message(e));
        })
        .finally(() => {
          if (!c.signal.aborted) load(false);
        });
    const t = setTimeout(refresh, 200);
    window.addEventListener("focus", refresh);
    return () => {
      clearTimeout(t);
      c.abort();
      window.removeEventListener("focus", refresh);
    };
  }, [filter, id]);
  return (
    <div className="m03">
      <h1>{admin ? "Duyệt sản phẩm" : "Yêu cầu của tôi"}</h1>
      {retry ? (
        <ProposalForm
          type={retry.type}
          productId={retry.product_id}
          retry={retry}
          close={() => edit(undefined)}
          done={done}
        />
      ) : id ? (
        <Review
          id={id}
          admin={admin}
          close={() => select(undefined)}
          done={done}
          edit={edit}
        />
      ) : (
        <>
          <div className="m03-bar">
            <input
              className="input"
              aria-label="Tìm yêu cầu"
              placeholder="Mã, tên sản phẩm, SKU…"
              value={filter.q}
              onChange={(e) =>
                filters({ ...filter, q: e.target.value, page: 1 })
              }
            />
            {(["status", "type"] as const).map((k) => (
              <select
                className="input"
                key={k}
                aria-label={k === "type" ? "Loại yêu cầu" : "Trạng thái"}
                value={filter[k]}
                onChange={(e) =>
                  filters({ ...filter, [k]: e.target.value, page: 1 })
                }
              >
                <option value="">
                  {k === "type" ? "Mọi loại yêu cầu" : "Mọi trạng thái"}
                </option>
                {Object.entries(k === "type" ? types : stages).map(([v, t]) => (
                  <option key={v} value={v}>
                    {t}
                  </option>
                ))}
              </select>
            ))}
            {admin ? (
              <select
                className="input"
                aria-label="Người gửi"
                value={filter.submitted_by}
                onChange={(e) =>
                  filters({ ...filter, submitted_by: e.target.value, page: 1 })
                }
              >
                <option value="">Tất cả người gửi</option>
                {people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            ) : (
              <Link to="/admin/products" className="btn-primary">
                Tạo đề xuất
              </Link>
            )}
          </div>
          {notice && <p role="status">{notice}</p>}
          <div className="card m03-box">
            {loading ? (
              "Đang tải yêu cầu…"
            ) : error ? (
              <p role="alert">{error}</p>
            ) : !rows.length ? (
              "Chưa có yêu cầu phù hợp."
            ) : (
              <table className="table">
                <thead>
                  <tr>
                    <th>Mã yêu cầu</th>
                    <th>Sản phẩm</th>
                    {admin && <th>Người gửi</th>}
                    <th>Ngày gửi</th>
                    <th>Trạng thái</th>
                    <th>Lý do và phản hồi</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id}>
                      <td>
                        {code(r.id)}
                        <small>{types[r.type]}</small>
                      </td>
                      <td>
                        {r.proposed_data.name || r.old_data?.name}
                        <small>{r.proposed_data.sku || r.old_data?.sku}</small>
                      </td>
                      {admin && <td>{r.submitter?.name}</td>}
                      <td>{date(r.submitted_at)}</td>
                      <td>
                        <span className={"m03-state " + r.status}>
                          {stages[r.status]}
                        </span>
                      </td>
                      <td>
                        {r.reason}
                        {r.feedback?.note && (
                          <small>Admin · {r.feedback.note}</small>
                        )}
                      </td>
                      <td>
                        <button
                          className="btn-outline"
                          onClick={() => {
                            notify("");
                            select(r.id);
                          }}
                        >
                          {admin && r.status === "pending"
                            ? "Xem và duyệt"
                            : "Xem chi tiết"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          {last > 1 && (
            <div className="m03-bar">
              <button
                disabled={filter.page === 1}
                onClick={() => filters({ ...filter, page: filter.page - 1 })}
              >
                Trước
              </button>
              {filter.page}/{last}
              <button
                disabled={filter.page >= last}
                onClick={() => filters({ ...filter, page: filter.page + 1 })}
              >
                Sau
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
