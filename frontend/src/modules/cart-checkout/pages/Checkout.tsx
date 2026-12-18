import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../../services/api";
import { demoMode } from "../../../services/demo";

import { useAuth } from "../../../shared/auth/AuthProvider";
export function Checkout() {
  const { user } = useAuth();
  const nav = useNavigate();

  const [f, setF] = useState({
    customer_name: user?.name || "",
    customer_email: user?.email || "",
    customer_phone: user?.phone || "",
    line1: "",
    city: "TP.HCM",
    note: "",
    payment_method: "cod",
    coupon_code: "",
  });

  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const submit = async (e: any) => {
    e.preventDefault();
    setErr("");
    setMsg("");

    try {
      const payload = {
        ...f,
        shipping_address: { line1: f.line1, city: f.city },
      };

      const r = await api.post("/checkout", payload);

      setMsg(`Đặt hàng thành công: ${r.data.data.code}`);

      setTimeout(() => nav(user ? "/my-orders" : "/"), 1200);
    } catch (e: any) {
      setErr(e?.response?.data?.message || "Đặt hàng thất bại.");
    }
  };

  const set = (k: string, v: string) => setF((s) => ({ ...s, [k]: v }));

  return (
    <div
      className="container-page"
      style={{ padding: "28px 20px", maxWidth: 920 }}
    >
      <h1 style={{ color: "#102A43" }}>Thanh toán</h1>

      <form
        onSubmit={submit}
        className="card"
        style={{
          padding: 20,
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,260px),1fr))",
          gap: 14,
        }}
      >
        <div>
          <label className="label">Họ tên</label>
          <input
            className="input"
            value={f.customer_name}
            onChange={(e) => set("customer_name", e.target.value)}
            required
          />
        </div>

        <div>
          <label className="label">Email</label>
          <input
            className="input"
            value={f.customer_email}
            onChange={(e) => set("customer_email", e.target.value)}
          />
        </div>

        <div>
          <label className="label">Số điện thoại</label>
          <input
            className="input"
            value={f.customer_phone}
            onChange={(e) => set("customer_phone", e.target.value)}
            required
          />
        </div>

        <div>
          <label className="label">Địa chỉ</label>
          <input
            className="input"
            value={f.line1}
            onChange={(e) => set("line1", e.target.value)}
            required
          />
        </div>

        <div>
          <label className="label">Tỉnh/Thành</label>
          <input
            className="input"
            value={f.city}
            onChange={(e) => set("city", e.target.value)}
            required
          />
        </div>

        <div>
          <label className="label">Mã giảm giá</label>
          <input
            className="input"
            value={f.coupon_code}
            onChange={(e) => set("coupon_code", e.target.value)}
            placeholder="BADMINTON10"
          />
        </div>

        <div>
          <label className="label">Thanh toán</label>
          <select
            className="input"
            value={f.payment_method}
            onChange={(e) => set("payment_method", e.target.value)}
          >
            <option value="cod">COD (khi nhận hàng)</option>
            {!demoMode && <option value="bank_transfer">Chuyển khoản</option>}
            <option value="stripe" disabled={demoMode}>
              Stripe (cần cấu hình thanh toán)
            </option>
          </select>
        </div>

        <div style={{ gridColumn: "1/-1" }}>
          <label className="label">Ghi chú</label>
          <textarea
            className="input"
            value={f.note}
            onChange={(e) => set("note", e.target.value)}
            rows={3}
          />
        </div>

        {err && (
          <div style={{ color: "#c0392b", gridColumn: "1/-1" }}>{err}</div>
        )}

        {msg && (
          <div
            style={{ color: "#087E8B", fontWeight: 700, gridColumn: "1/-1" }}
          >
            {msg}
          </div>
        )}

        <div style={{ gridColumn: "1/-1" }}>
          <button className="btn-primary" type="submit">
            Xác nhận đặt hàng
          </button>
        </div>
      </form>
    </div>
  );
}
