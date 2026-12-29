import { useEffect, useState } from "react";
import { useAuth } from "../../../shared/auth/AuthProvider";
import { money } from "../../../shared/ui/format";
import {
  collectCodPayment,
  fetchAdminPaymentDetail,
  fetchAdminPayments,
  refundStripePayment,
  type PaymentRecord,
} from "../services/paymentApi";

export function AdminPayments() {
  const { user } = useAuth();
  const isAdmin = Boolean(user?.roles.includes("ADMIN"));

  const [items, setItems] = useState<PaymentRecord[]>([]);
  const [selected, setSelected] = useState<PaymentRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [providerFilter, setProviderFilter] = useState("");
  const [refundReason, setRefundReason] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetchAdminPayments({
        status: statusFilter || undefined,
        provider: providerFilter || undefined,
        per_page: 30,
      });
      setItems(res.data || []);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || "Không thể tải danh sách thanh toán.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [statusFilter, providerFilter]);

  const inspectDetail = async (id: number) => {
    setError("");
    try {
      const res = await fetchAdminPaymentDetail(id);
      setSelected(res.data);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || "Không thể tải chi tiết giao dịch.";
      setError(msg);
    }
  };

  const handleRefund = async (orderId: number) => {
    const reason = refundReason.trim() || "Hoàn tiền đơn hủy theo yêu cầu";
    setError("");
    setNotice("");
    try {
      await refundStripePayment(orderId, { reason, cancel_order: true });
      setNotice("Đã hoàn tiền Stripe thành công.");
      setRefundReason("");
      setSelected(null);
      await load();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || "Hoàn tiền thất bại.";
      setError(msg);
    }
  };

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <h1 style={{ margin: 0, color: "#102A43" }}>Quản lý & đối soát thanh toán</h1>

      {error && (
        <div
          className="card"
          style={{ padding: 12, background: "#fff5f5", color: "#c53030" }}
        >
          {error}
        </div>
      )}

      {notice && (
        <div
          className="card"
          style={{ padding: 12, background: "#f0fff4", color: "#2f855a" }}
        >
          {notice}
        </div>
      )}

      <div
        className="card"
        style={{ padding: 14, display: "flex", gap: 10, flexWrap: "wrap" }}
      >
        <select
          className="input"
          style={{ width: "auto", minWidth: 160, fontSize: 16 }}
          value={providerFilter}
          onChange={(e) => setProviderFilter(e.target.value)}
        >
          <option value="">Tất cả cổng</option>
          <option value="stripe">Stripe</option>
          <option value="cod">COD</option>
        </select>
        <select
          className="input"
          style={{ width: "auto", minWidth: 180, fontSize: 16 }}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">Tất cả trạng thái</option>
          <option value="pending">Chờ thanh toán</option>
          <option value="paid">Đã thanh toán</option>
          <option value="failed">Thất bại</option>
          <option value="cancelled">Đã hủy</option>
          <option value="refunded">Đã hoàn tiền</option>
        </select>
        <button type="button" className="btn-outline" onClick={load}>
          Làm mới
        </button>
      </div>

      <div
        className="card"
        tabIndex={0}
        role="region"
        aria-label="Bảng thanh toán có thể cuộn ngang"
        style={{ padding: 16, overflowX: "auto" }}
      >
        {loading ? (
          <div style={{ padding: 20, color: "#627d98" }}>Đang tải...</div>
        ) : items.length === 0 ? (
          <div style={{ padding: 20, color: "#627d98" }}>
            Chưa có giao dịch thanh toán.
          </div>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Đơn hàng</th>
                <th>Cổng</th>
                <th>Số tiền</th>
                <th>Trạng thái</th>
                <th>Thời gian trả</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {items.map((p) => (
                <tr key={p.id}>
                  <td>
                    <strong>{p.order?.code || `#${p.order_id}`}</strong>
                    <div style={{ fontSize: 12, color: "#627d98" }}>
                      {p.order?.customer_name}
                    </div>
                  </td>
                  <td>{p.provider.toUpperCase()}</td>
                  <td>{money(Number(p.amount))}</td>
                  <td>
                    <span className="badge">{p.status}</span>
                  </td>
                  <td>
                    {p.paid_at
                      ? new Date(p.paid_at).toLocaleString("vi-VN")
                      : "-"}
                  </td>
                  <td>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      <button
                        type="button"
                        className="btn-outline"
                        style={{ padding: "5px 10px", fontSize: 13 }}
                        onClick={() => inspectDetail(p.id)}
                      >
                        Lịch sử
                      </button>
                      {p.provider === "cod" &&
                        p.status !== "paid" &&
                        p.order?.status !== "cancelled" && (
                          <button
                            type="button"
                            className="btn-outline"
                            style={{ padding: "5px 10px", fontSize: 13 }}
                            onClick={async () => {
                              await collectCodPayment(
                                p.order_id,
                                "Xác nhận thu COD",
                              );
                              setNotice("Đã xác nhận thu tiền COD.");
                              await load();
                            }}
                          >
                            Thu tiền COD
                          </button>
                        )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {selected && (
        <div className="card" style={{ padding: 18, display: "grid", gap: 12 }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <h2 style={{ margin: 0, fontSize: 18, color: "#102A43" }}>
              Chi tiết giao dịch #{selected.id} ({selected.order?.code})
            </h2>
            <button
              type="button"
              className="btn-outline"
              onClick={() => setSelected(null)}
            >
              Đóng
            </button>
          </div>
          {isAdmin &&
            selected.provider === "stripe" &&
            selected.status === "paid" && (
              <div
                style={{
                  display: "flex",
                  gap: 8,
                  flexWrap: "wrap",
                  alignItems: "center",
                }}
              >
                <input
                  className="input"
                  style={{ flex: "1 1 240px", fontSize: 16 }}
                  placeholder="Lý do hoàn tiền..."
                  value={refundReason}
                  onChange={(e) => setRefundReason(e.target.value)}
                />
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => handleRefund(selected.order_id)}
                >
                  Hoàn tiền Stripe
                </button>
              </div>
            )}
          <div style={{ overflowX: "auto" }}>
            <table className="table">
              <thead>
                <tr>
                  <th>Thời gian</th>
                  <th>Sự kiện</th>
                  <th>Trạng thái</th>
                  <th>Ghi chú</th>
                </tr>
              </thead>
              <tbody>
                {(selected.events || []).map((ev) => (
                  <tr key={ev.id}>
                    <td>{new Date(ev.created_at).toLocaleString("vi-VN")}</td>
                    <td>
                      <code>{ev.event_type}</code>
                    </td>
                    <td>{ev.status}</td>
                    <td>{ev.note || "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
