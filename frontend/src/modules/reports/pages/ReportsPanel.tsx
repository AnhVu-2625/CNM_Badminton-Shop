import { Download } from "lucide-react";
import "../../../shared/styles/management.css";
import { useManagement } from "../../../shared/management/context";
import { RevenueChart } from "../components/RevenueChart";
export function ReportsPanel() {
  const { period, setPeriod, state, exportReport, orderTable } =
    useManagement();
  return (
    <>
      <div className="mg-report-filter">
        <label>
          Khoảng thời gian
          <select value={period} onChange={(e) => setPeriod(e.target.value)}>
            <option value="all">Toàn bộ dữ liệu demo</option>
            <option value="recent">Từ 13/12 đến 16/12/2026</option>
          </select>
        </label>
        <span>
          Doanh thu tính theo đơn hoàn thành, đã thanh toán. Không phải lợi
          nhuận.
        </span>
      </div>
      <section className="mg-card">
        <div className="mg-card-heading">
          <h2>Doanh thu theo ngày</h2>
          <span className="mg-role-pill">DEMO REPORT</span>
        </div>
        <RevenueChart
          orders={state.orders.filter(
            (o) => period === "all" || o.date >= "2026-12-13",
          )}
        />
      </section>
      <section className="mg-card mg-spaced">
        <div className="mg-card-heading">
          <h2>Đối soát đơn hàng</h2>
          <button className="mg-text-button" onClick={exportReport}>
            Xuất CSV <Download size={15} />
          </button>
        </div>
        {orderTable(
          state.orders.filter(
            (o) => period === "all" || o.date >= "2026-12-13",
          ),
        )}
      </section>
    </>
  );
}
