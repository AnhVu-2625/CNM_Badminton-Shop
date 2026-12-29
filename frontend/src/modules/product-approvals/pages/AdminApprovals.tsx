import { useEffect, useState } from "react";
import { api } from "../../../services/api";
import type { ApprovalRequest } from "../../../types/index";

import { useAuth } from "../../../shared/auth/AuthProvider";
export function AdminApprovals() {
  const { user } = useAuth();
  const isAdmin = user?.roles.includes("ADMIN");

  const [items, setItems] = useState<ApprovalRequest[]>([]);
  const [msg, setMsg] = useState("");

  const load = () =>
    api
      .get("/admin/product-approvals?per_page=20")
      .then((r) => setItems(r.data.data || []));

  useEffect(() => {
    load();
  }, []);

  const act = async (id: number, action: "approve" | "reject") => {
    if (action === "reject") {
      const reason = prompt("Lý do từ chối:");
      if (!reason) return;
      await api.post(`/admin/product-approvals/${id}/reject`, { reason });
    } else {
      await api.post(`/admin/product-approvals/${id}/approve`, {});
    }

    setMsg("Đã xử lý yêu cầu.");
    load();
  };

  return (
    <div>
      <h1 style={{ margin: "0 0 16px", color: "#102A43" }}>
        Duyệt yêu cầu sản phẩm
      </h1>

      {msg && <div style={{ marginBottom: 10, color: "#087E8B" }}>{msg}</div>}

      <div
        className="card"
        tabIndex={0}
        role="region"
        aria-label="Bảng dữ liệu có thể cuộn ngang"
        style={{ padding: 16, overflowX: "auto" }}
      >
        <table className="table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Loại</th>
              <th>Sản phẩm / Đề xuất</th>
              <th>Người gửi</th>
              <th>Trạng thái</th>
              <th></th>
            </tr>
          </thead>

          <tbody>
            {items.map((a) => (
              <tr key={a.id}>
                <td>{a.id}</td>
                <td>{a.type}</td>
                <td>
                  <div style={{ fontWeight: 600 }}>
                    {a.product?.name || a.proposed_data?.name}
                  </div>
                  <div style={{ fontSize: 12, color: "#627d98" }}>
                    SKU: {a.proposed_data?.sku || a.product?.sku}
                  </div>
                </td>
                <td>{a.submitter?.name}</td>
                <td>
                  <span
                    className="badge"
                    style={{
                      background:
                        a.status === "pending"
                          ? "#fff7e6"
                          : a.status === "approved"
                            ? "#e8f8ef"
                            : "#fdeeee",
                      color:
                        a.status === "pending"
                          ? "#b7791f"
                          : a.status === "approved"
                            ? "#2f855a"
                            : "#c53030",
                    }}
                  >
                    {a.status}
                  </span>
                </td>

                <td style={{ display: "flex", gap: 8 }}>
                  {isAdmin && a.status === "pending" && (
                    <>
                      <button
                        className="btn-primary"
                        style={{ padding: "8px 10px" }}
                        onClick={() => act(a.id, "approve")}
                      >
                        Duyệt
                      </button>
                      <button
                        className="btn-outline"
                        onClick={() => act(a.id, "reject")}
                      >
                        Từ chối
                      </button>
                    </>
                  )}
                </td>
              </tr>
            ))}

            {items.length === 0 && (
              <tr>
                <td colSpan={6} style={{ padding: 20, color: "#627d98" }}>
                  Chưa có yêu cầu.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
