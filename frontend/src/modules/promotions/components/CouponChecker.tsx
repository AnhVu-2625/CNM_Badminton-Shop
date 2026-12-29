import { useState } from "react";
import { money } from "../../../shared/ui/format";
import { validateCoupon, type CouponValidateResponse } from "../services/promotionApi";

interface CouponCheckerProps {
  subtotal: number;
  items?: Array<{ variant_id?: number; product_id?: number; quantity?: number }>;
  initialCode?: string;
  onApplied?: (result: CouponValidateResponse | null, code: string) => void;
}

export function CouponChecker({
  subtotal,
  items,
  initialCode = "",
  onApplied,
}: CouponCheckerProps) {
  const [code, setCode] = useState(initialCode);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<CouponValidateResponse | null>(null);
  const [error, setError] = useState("");

  const handleCheck = async () => {
    const trimmed = code.trim().toUpperCase();
    if (!trimmed) {
      setError("Vui lòng nhập mã giảm giá.");
      setResult(null);
      onApplied?.(null, "");
      return;
    }

    setLoading(true);
    setError("");
    try {
      const data = await validateCoupon({ code: trimmed, subtotal, items });
      setResult(data);
      setCode(data.code || trimmed);
      onApplied?.(data, data.code || trimmed);
    } catch (err: unknown) {
      const apiMsg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || "Không thể kiểm tra mã giảm giá.";
      setError(apiMsg);
      setResult(null);
      onApplied?.(null, "");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ display: "grid", gap: 8 }}>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <input
          className="input"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="Nhập mã giảm giá (VD: BADMINTON10)"
          style={{ flex: "1 1 200px", fontSize: 16 }}
        />
        <button
          type="button"
          className="btn-outline"
          onClick={handleCheck}
          disabled={loading}
        >
          {loading ? "Đang kiểm tra..." : "Áp dụng mã"}
        </button>
      </div>
      {error && (
        <div style={{ color: "#c53030", fontSize: 13, fontWeight: 600 }}>
          {error}
        </div>
      )}
      {result?.valid && (
        <div style={{ color: "#2f855a", fontSize: 13, fontWeight: 600 }}>
          {result.message} Giảm {money(result.discount_amount)} (còn{" "}
          {money(result.final_subtotal)}).
        </div>
      )}
    </div>
  );
}
