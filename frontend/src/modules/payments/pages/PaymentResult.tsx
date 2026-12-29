import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { money } from "../../../shared/ui/format";
import {
  createStripeSession,
  fetchOrderPaymentStatus,
} from "../services/paymentApi";

interface OrderPaymentState {
  order_id: number;
  order_code: string;
  order_status: string;
  payment_method: string;
  payment_status: string;
  total: number | string;
}

export function PaymentResult() {
  const [params] = useSearchParams();
  const orderId = Number(params.get("order_id") || 0);
  const redirectHint = params.get("redirect_status") || "";

  const [data, setData] = useState<OrderPaymentState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retrying, setRetrying] = useState(false);

  const loadStatus = async () => {
    if (!orderId) {
      setError("Thiếu mã đơn hàng để kiểm tra thanh toán.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await fetchOrderPaymentStatus(orderId);
      setData(res.data);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || "Không thể kiểm tra trạng thái thanh toán.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStatus();
  }, [orderId]);

  const handleRetryStripe = async () => {
    if (!orderId) return;
    setRetrying(true);
    setError("");
    try {
      const res = await createStripeSession(orderId);
      const url = res?.data?.checkout_url;
      if (url) {
        window.location.href = url;
      }
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || "Không thể khởi tạo lại phiên Stripe.";
      setError(msg);
    } finally {
      setRetrying(false);
    }
  };

  return (
    <div
      className="container-page"
      style={{ padding: "32px 20px", maxWidth: 680 }}
    >
      <div className="card" style={{ padding: 24, display: "grid", gap: 14 }}>
        <h1 style={{ margin: 0, color: "#102A43", fontSize: 24 }}>
          Kết quả thanh toán
        </h1>

        {loading && (
          <div style={{ color: "#627d98" }}>
            Đang xác minh trạng thái thanh toán từ máy chủ...
          </div>
        )}

        {error && (
          <div
            style={{
              padding: 12,
              borderRadius: 10,
              background: "#fff5f5",
              color: "#c53030",
            }}
          >
            {error}
          </div>
        )}

        {!loading && data && (
          <>
            <div style={{ fontSize: 15, color: "#334b61" }}>
              Đơn hàng: <strong>{data.order_code}</strong> · Tổng tiền:{" "}
              <strong>{money(Number(data.total))}</strong>
            </div>

            {data.payment_status === "paid" && (
              <div
                style={{
                  padding: 14,
                  borderRadius: 12,
                  background: "#e8f8ef",
                  color: "#2f855a",
                  fontWeight: 600,
                }}
              >
                Thanh toán đã được xác nhận thành công. Đơn hàng của bạn đang
                được xử lý.
              </div>
            )}

            {data.payment_status === "pending" && (
              <div
                style={{
                  padding: 14,
                  borderRadius: 12,
                  background: "#fffbeb",
                  color: "#975a16",
                }}
              >
                {redirectHint === "cancelled"
                  ? "Bạn đã hủy bước thanh toán trên Stripe. Nếu chưa hoàn tất, bạn có thể thử thanh toán lại."
                  : "Hệ thống đang chờ xác nhận webhook từ Stripe. Trạng thái sẽ cập nhật ngay khi Stripe xác nhận thành công."}
              </div>
            )}

            {(data.payment_status === "failed" ||
              data.order_status === "cancelled") && (
              <div
                style={{
                  padding: 14,
                  borderRadius: 12,
                  background: "#fdeeee",
                  color: "#c53030",
                }}
              >
                Thanh toán chưa thành công hoặc đơn hàng đã bị hủy.
              </div>
            )}

            {data.payment_status === "refunded" && (
              <div
                style={{
                  padding: 14,
                  borderRadius: 12,
                  background: "#eef6ff",
                  color: "#2b6cb0",
                }}
              >
                Giao dịch đã được hoàn tiền.
              </div>
            )}

            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              {data.payment_status === "pending" && (
                <button
                  type="button"
                  className="btn-outline"
                  onClick={loadStatus}
                >
                  Kiểm tra lại trạng thái
                </button>
              )}
              {data.payment_method === "stripe" &&
                data.payment_status === "pending" &&
                data.order_status !== "cancelled" && (
                  <button
                    type="button"
                    className="btn-primary"
                    disabled={retrying}
                    onClick={handleRetryStripe}
                  >
                    {retrying
                      ? "Đang chuyển Stripe..."
                      : (redirectHint ? "Thanh toán lại qua Stripe" : "Thanh toán qua Stripe")}
                  </button>
                )}
              <Link to="/my-orders" className="btn-outline">
                Xem đơn hàng của tôi
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
