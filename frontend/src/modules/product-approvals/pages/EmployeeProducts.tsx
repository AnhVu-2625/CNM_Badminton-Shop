import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { api } from "../../../services/api";
import { money } from "../../../shared/ui/format";
import { ProposalForm } from "../components/ProposalForm";
import {
  message,
  statuses,
  type Draft,
  type Approval,
} from "../services/approvals";
import "../approval.css";
export function EmployeeProducts() {
  const [edit, setEdit] = useState<{ type: Approval["type"]; id?: number }>();
  const [q, search] = useState(""),
    [page, go] = useState(1),
    [last, setLast] = useState(1);
  const [rows, setRows] = useState<Draft[]>([]),
    [loading, load] = useState(true),
    [notice, notify] = useState(""),
    [error, fail] = useState("");
  useEffect(() => {
    const c = new AbortController();
    load(true);
    fail("");
    const refresh = () =>
      api
        .get("/admin/products", { params: { q, page }, signal: c.signal })
        .then(({ data }) => {
          setRows(data.data);
          setLast(data.last_page);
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
  }, [q, page, edit]);
  return (
    <div className="m03">
      <h1>Quản lý sản phẩm</h1>
      {edit ? (
        <ProposalForm
          type={edit.type}
          productId={edit.id}
          close={() => setEdit(undefined)}
          done={(m) => {
            notify(m);
            setEdit(undefined);
          }}
        />
      ) : (
        <>
          <div className="m03-bar">
            <input
              aria-label="Tìm sản phẩm"
              className="input"
              placeholder="Tên sản phẩm hoặc SKU"
              value={q}
              onChange={(e) => {
                search(e.target.value);
                go(1);
              }}
            />
            <button
              className="btn-primary"
              onClick={() => setEdit({ type: "create" })}
            >
              Đề xuất thêm sản phẩm
            </button>
            <Link to="/admin/product-requests">Yêu cầu của tôi</Link>
          </div>
          {notice && <p role="status">{notice}</p>}
          <div className="card m03-box">
            {loading ? (
              "Đang tải sản phẩm…"
            ) : error ? (
              <p role="alert">{error}</p>
            ) : !rows.length ? (
              "Không có sản phẩm phù hợp."
            ) : (
              <table className="table">
                <thead>
                  <tr>
                    <th>Sản phẩm</th>
                    <th>Giá bán</th>
                    <th>Trạng thái</th>
                    <th>Đề xuất</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <strong>{r.name}</strong>
                        <small>{r.sku}</small>
                      </td>
                      <td>{money(Number(r.base_price))}</td>
                      <td>{statuses[r.status!] || r.status}</td>
                      <td>
                        {r.status !== "inactive" && (
                          <div className="m03-bar">
                            <button
                              className="btn-outline"
                              onClick={() =>
                                setEdit({ type: "update", id: r.id })
                              }
                            >
                              Chỉnh sửa
                            </button>
                            <button
                              className="btn-outline"
                              onClick={() =>
                                setEdit({ type: "delete", id: r.id })
                              }
                            >
                              Ngừng bán
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          {last > 1 && (
            <div className="m03-bar">
              <button disabled={page <= 1} onClick={() => go(page - 1)}>
                Trước
              </button>
              {page}/{last}
              <button disabled={page >= last} onClick={() => go(page + 1)}>
                Sau
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
