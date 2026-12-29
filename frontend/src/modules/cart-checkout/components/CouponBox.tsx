import { useState } from "react";
import type { CheckoutPreview } from "../services/cartApi";

export function CouponBox({
  coupon,
  busy,
  onApply,
}: {
  coupon: CheckoutPreview["coupon"];
  busy: boolean;
  onApply: (code: string) => void;
}) {
  const [code, setCode] = useState("");
  if (coupon?.valid)
    return (
      <div className="cc-coupon-on">
        <span>
          Đang dùng mã <strong>{coupon.code}</strong>
        </span>
        <button
          type="button"
          className="cc-link"
          disabled={busy}
          onClick={() => {
            setCode("");
            onApply("");
          }}
        >
          Bỏ mã
        </button>
      </div>
    );

  const apply = () => code.trim() && onApply(code.trim());
  return (
    <div className="cc-coupon">
      <label className="label" htmlFor="checkout-coupon">
        Mã ưu đãi
      </label>
      <div>
        <input
          id="checkout-coupon"
          className="input"
          placeholder="Nhập mã ưu đãi"
          autoCapitalize="characters"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault(); // Enter here applies the code, it must not place the order.
            apply();
          }}
        />
        <button type="button" className="btn-outline" disabled={busy || !code.trim()} onClick={apply}>
          Áp dụng
        </button>
      </div>
      {coupon && (
        <em className="cc-problem" role="alert">
          {coupon.message}
        </em>
      )}
    </div>
  );
}
