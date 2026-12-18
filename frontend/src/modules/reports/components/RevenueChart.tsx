import { TrendingUp } from "lucide-react";
import "../../../shared/styles/management.css";
import type { DemoOrder } from "../../../shared/demo/index";
import { money } from "../../../shared/management/ui";
export function RevenueChart({ orders }: { orders: DemoOrder[] }) {
  const dates = [...new Set(orders.map((o) => o.date))].sort(),
    values = dates.map((date) =>
      orders
        .filter((o) => o.date === date && o.paid && o.status === "completed")
        .reduce((sum, o) => sum + o.total, 0),
    ),
    max = Math.max(1, ...values);
  return (
    <div className="mg-chart">
      <div className="mg-chart-total">
        <strong>{money(values.reduce((sum, n) => sum + n, 0))}</strong>
        <span>
          <TrendingUp size={14} /> Doanh thu hợp lệ trong kỳ
        </span>
      </div>
      <div
        className="mg-chart-bars"
        role="img"
        aria-label={
          "Doanh thu theo ngày: " +
          dates.map((d, i) => d + ": " + money(values[i])).join("; ")
        }
      >
        {dates.map((day, i) => (
          <div key={day}>
            <span className="mg-chart-value">
              {values[i] ? (values[i] / 1000000).toFixed(2) + "tr" : "0"}
            </span>
            <div className="mg-chart-track">
              <div
                style={{ height: Math.max(2, (values[i] / max) * 100) + "%" }}
              />
            </div>
            <small>{day.slice(8)}/12</small>
          </div>
        ))}
      </div>
      <span className="mg-chart-note">
        Giá trị bằng 0 nếu chưa có đơn hoàn thành và thanh toán trong ngày.
      </span>
    </div>
  );
}
