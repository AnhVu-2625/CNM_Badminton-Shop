import { OrderTools } from "../../badminton-utilities/components/OrderTools";
import { useEffect, useState } from "react";
import { api } from "../../../services/api";
import type { Order } from "../../../types/index";

import { money } from "../../../shared/ui/format";
export function AdminOrders() {
  const [items, setItems] = useState<Order[]>([]);
  const [msg, setMsg] = useState("");

  const load = () =>
    api
      .get("/admin/orders?per_page=20")
      .then((r) => setItems(r.data.data || []));

  useEffect(() => {
    load();
  }, []);

  const update = async (id: number, status: string) => {
    try {
      await api.patch(`/admin/orders/${id}/status`, { status });
    } catch {
      setMsg("Không thể cập nhật. Đơn căng cước chỉ được hủy trước xác nhận.");
      return;
    }
    setMsg("Đã cập nhật trạng thái.");
    load();
  };

  return (
    <div>
      <h1 style={{ margin: "0 0 16px", color: "#102A43" }}>Quản lý đơn hàng</h1>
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
              <th>Mã</th>
              <th>Khách</th>
              <th>SĐT</th>
              <th>Tổng</th>
              <th>Thanh toán</th>
              <th>Trạng thái</th>
              <th>Cập nhật</th>
            </tr>
          </thead>

          <tbody>
            {items.map((o) => (
              <tr key={o.id}>
                <td>{o.code}<OrderTools order={o} /></td>
                <td>{o.customer_name}</td>
                <td>{o.customer_phone}</td>
                <td>{money(o.total)}</td>
                <td>
                  {o.payment_status}/{o.payment_method}
                </td>
                <td>
                  <span
                    className="badge"
                    style={{ background: "#eef6ff", color: "#2b6cb0" }}
                  >
                    {o.status}
                  </span>
                </td>

                <td>
                  <select
                    className="input"
                    value={o.status}
                    onChange={(e) => update(o.id, e.target.value)}
                    style={{ minWidth: 150 }}
                  >
                    {[
                      "pending",
                      "confirmed",
                      "processing",
                      "shipping",
                      "completed",
                      "cancelled",
                      "returned",
                    ].filter(s => !o.items?.some(i => i.stringing) || s === o.status ||
                      (o.status === "pending" || !["pending", "cancelled"].includes(s)) &&
                      !["cancelled","returned"].includes(o.status)).map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
