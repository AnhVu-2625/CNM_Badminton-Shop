import { useCallback, useEffect, useState } from "react";
import { api } from "../../../services/api";
import { demoMode } from "../../../services/demo";
import { authError } from "../../authentication/services/errors";
import "../../authentication/authentication.css";
type Delivery = {
  id: number;
  kind: string;
  recipient: string;
  status: string;
  attempts: number;
  error_code: string | null;
  created_at: string;
  sent_at: string | null;
};
const kinds: Record<string, string> = { welcome: "Chào mừng", order_status: "Trạng thái đơn", order: "Xác nhận đơn", payment: "Thanh toán", reminder: "Nhắc thay cước", registration_otp: "OTP đăng ký", otp: "OTP mật khẩu", test: "Kiểm tra" };
const labels: Record<string, string> = {
  pending: "Chờ gửi",
  sending: "Đang gửi",
  sent: "Đã gửi",
  failed: "Lỗi gửi",
  cancelled: "Đã hủy",
};
export function EmailPanel() {
  const [rows, setRows] = useState<Delivery[]>([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const load = useCallback(async () => {
    if (demoMode) return;
    setLoading(true);
    try {
      const r = await api.get("/admin/emails", { params: { page } });
      setRows(r.data.data);
      setPages(r.data.last_page);
    } catch (e) {
      setError(authError(e));
    } finally {
      setLoading(false);
    }
  }, [page]);
  useEffect(() => {
    void load();
  }, [load]);
  async function send(path: string) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const r = await api.post(path);
      setMessage(r.data.message);
      await load();
    } catch (e) {
      setError(authError(e));
    } finally {
      setBusy(false);
    }
  }
  if (demoMode)
    return (
      <section className="tv1-card">
        <h2>Gửi email</h2>
        <p>
          Nhật ký và gửi thử dùng API thật. Bản demo trình duyệt không gửi thư.
        </p>
      </section>
    );
  return (
    <section className="tv1-card">
      <h2>Nhật ký gửi email</h2>
      <p>
        Email kiểm tra chỉ gửi tới địa chỉ tài khoản Admin hiện tại. Khi chưa
        cấu hình SMTP Mailtrap, xem lỗi và cấu hình dịch vụ trước khi gửi lại.
      </p>
      <div className="tv1-actions">
        <button disabled={busy} onClick={() => void send("/admin/emails/test")}>
          Gửi email kiểm tra
        </button>
        <button
          disabled={loading || busy}
          onClick={() => {
            setError("");
            void load();
          }}
        >
          Tải lại
        </button>
      </div>
      {message && (
        <p role="status" className="tv1-note">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="tv1-note tv1-error">
          {error}
        </p>
      )}
      {loading ? (
        <p role="status">Đang tải email...</p>
      ) : !rows.length ? (
        <p>Chưa có email trong nhật ký.</p>
      ) : (
        <div
          className="tv1-table"
          role="region"
          aria-label="Nhật ký email"
          tabIndex={0}
        >
          <table>
            <thead>
              <tr>
                <th>Loại</th>
                <th>Người nhận</th>
                <th>Trạng thái</th>
                <th>Lần thử</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>
                    {kinds[r.kind] || r.kind}
                    <small>
                      {new Date(r.created_at).toLocaleString("vi-VN")}
                    </small>
                  </td>
                  <td>{r.recipient}</td>
                  <td>
                    {labels[r.status] || r.status}
                    {r.error_code && (
                      <small>Không gửi được, hãy kiểm tra dịch vụ email.</small>
                    )}
                  </td>
                  <td>{r.attempts}</td>
                  <td>
                    {["pending", "failed"].includes(r.status) && (
                      <div className="tv1-actions">
                        <button
                          disabled={busy}
                          onClick={() =>
                            void send("/admin/emails/" + r.id + "/retry")
                          }
                        >
                          Gửi lại
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="tv1-actions">
        <button
          disabled={page <= 1 || loading}
          onClick={() => setPage((p) => p - 1)}
        >
          Trang trước
        </button>
        <span>
          Trang {page}/{pages}
        </span>
        <button
          disabled={page >= pages || loading}
          onClick={() => setPage((p) => p + 1)}
        >
          Trang sau
        </button>
      </div>
    </section>
  );
}
