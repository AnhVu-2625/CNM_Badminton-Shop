import { Tag } from "lucide-react";
import "../../../shared/styles/management.css";
import { useManagement } from "../../../shared/management/context";
import { money } from "../../../shared/management/ui";
export function PromotionsPanel() {
  const { state, admin, update } = useManagement();
  return (
    <div className="mg-coupon-grid">
      {state.coupons.map((c) => (
        <section className="mg-card mg-coupon" key={c.id}>
          <div>
            <Tag size={23} />
            <span
              className={
                "mg-badge " +
                (c.active ? "status-approved" : "status-withdrawn")
              }
            >
              {c.active ? "Đang áp dụng" : "Tạm dừng"}
            </span>
          </div>
          <span className="mg-coupon-percent">
            {c.percent}
            <small>%</small>
          </span>
          <h2>{c.code}</h2>
          <p>
            Đơn tối thiểu {money(c.minimum)}
            <br />
            Mã giảm giá minh họa trong bản demo.
          </p>
          {admin ? (
            <button
              className="mg-button secondary"
              onClick={() =>
                update(
                  (d) => {
                    d.coupons.find((i) => i.id === c.id)!.active = !c.active;
                  },
                  c.active ? `Đã tạm dừng ${c.code}` : `Đã kích hoạt ${c.code}`,
                )
              }
            >
              {c.active ? "Tạm dừng mã" : "Kích hoạt mã"}
            </button>
          ) : (
            <span className="mg-subtle">Nhân viên chỉ có quyền tra cứu.</span>
          )}
        </section>
      ))}
    </div>
  );
}
