import { OrderTools } from "../../badminton-utilities/components/OrderTools";
import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { api } from "../../../services/api";
import type { Order } from "../../../types/index";

import { useAuth } from "../../../shared/auth/AuthProvider";
import { money } from "../../../shared/ui/format";
export function MyOrders() {
  const { user } = useAuth();
  const [items, setItems] = useState<Order[]>([]);

  const load = () => api.get("/my/orders").then((r) => setItems(r.data.data || []));
  useEffect(() => {
    if (user) void load();
  }, [user]);

  if (!user) return <Navigate to="/login" replace />;

  return (
    <div className="container-page" style={{ padding: "28px 20px" }}>
      <h1 style={{ color: "#102A43" }}>Đơn hàng của tôi</h1>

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
              <th>Ngày</th>
              <th>Tổng</th>
              <th>Thanh toán</th>
              <th>Trạng thái</th>
            </tr>
          </thead>

          <tbody>
            {items.map((o) => (
              <tr key={o.id}>
                <td>{o.code}<OrderTools order={o} customer={user.roles.includes("CUSTOMER")} reload={load} /></td>
                <td>{new Date(o.created_at).toLocaleString("vi-VN")}</td>
                <td>{money(o.total)}</td>
                <td>{o.payment_status}</td>
                <td>{o.status}</td>
              </tr>
            ))}

            {items.length === 0 && (
              <tr>
                <td colSpan={5} style={{ padding: 20, color: "#627d98" }}>
                  Bạn chưa có đơn hàng.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
