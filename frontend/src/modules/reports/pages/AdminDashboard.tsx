import { useEffect, useState } from "react";
import { api } from "../../../services/api";
import { money } from "../../../shared/ui/format";
function Stat({
  label,
  value,
  accent,
}: {
  label: string;
  value: any;
  accent?: string;
}) {
  return (
    <div className="card" style={{ padding: 18 }}>
      <div style={{ color: "#627d98", fontSize: 13, fontWeight: 700 }}>
        {label}
      </div>

      <div
        style={{
          fontSize: 28,
          fontWeight: 800,
          color: accent || "#102A43",
          marginTop: 6,
        }}
      >
        {value}
      </div>
    </div>
  );
}

export function AdminDashboard() {
  const [d, setD] = useState<any>(null);

  useEffect(() => {
    api
      .get("/admin/dashboard/stats")
      .then((r) => setD(r.data.data))
      .catch(() => {});
  }, []);

  if (!d)
    return (
      <div className="card" style={{ padding: 20 }}>
        Đang tải dashboard...
      </div>
    );

  const max = Math.max(
    1,
    ...(d.revenueByDay || []).map((x: any) => Number(x.revenue)),
  );

  return (
    <div>
      <h1 style={{ margin: "0 0 16px", color: "#102A43" }}>Dashboard</h1>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))",
          gap: 14,
        }}
      >
        <Stat label="Doanh thu" value={money(d.revenue)} accent="#087E8B" />

        <Stat label="Tổng đơn hàng" value={d.totalOrders} />

        <Stat label="Đơn chờ xử lý" value={d.pendingOrders} accent="#d97706" />

        <Stat label="Sản phẩm" value={d.totalProducts} />

        <Stat label="Sắp hết hàng" value={d.lowStock} accent="#c0392b" />

        <Stat label="Khách hàng" value={d.totalCustomers} />
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit,minmax(320px,1fr))",
          gap: 16,
          marginTop: 16,
        }}
      >
        <div className="card" style={{ padding: 18 }}>
          <div style={{ fontWeight: 800, color: "#102A43", marginBottom: 12 }}>
            Doanh thu theo ngày
          </div>

          <div
            style={{ display: "flex", alignItems: "end", gap: 8, height: 180 }}
          >
            {(d.revenueByDay || []).slice(-10).map((x: any) => (
              <div key={x.day} style={{ flex: 1, textAlign: "center" }}>
                <div
                  style={{
                    height: Math.max(6, (Number(x.revenue) / max) * 140),
                    background: "linear-gradient(180deg,#0aa2b1,#087E8B)",
                    borderRadius: 8,
                  }}
                ></div>

                <div style={{ fontSize: 10, color: "#627d98", marginTop: 6 }}>
                  {String(x.day).slice(5)}
                </div>
              </div>
            ))}

            {(!d.revenueByDay || d.revenueByDay.length === 0) && (
              <div style={{ color: "#627d98" }}>Chưa có dữ liệu.</div>
            )}
          </div>
        </div>

        <div className="card" style={{ padding: 18 }}>
          <div style={{ fontWeight: 800, color: "#102A43", marginBottom: 12 }}>
            Sản phẩm bán chạy
          </div>

          {(d.topProducts || []).map((p: any) => (
            <div
              key={p.product_name}
              style={{
                display: "flex",
                justifyContent: "space-between",
                padding: "10px 0",
                borderBottom: "1px solid #eef2f6",
              }}
            >
              <span>{p.product_name}</span>
              <b>{p.qty}</b>
            </div>
          ))}
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit,minmax(320px,1fr))",
          gap: 16,
          marginTop: 16,
        }}
      >
        <div className="card" style={{ padding: 18 }}>
          <div style={{ fontWeight: 800, color: "#102A43", marginBottom: 10 }}>
            Đơn hàng gần đây
          </div>

          <table className="table">
            <thead>
              <tr>
                <th>Mã</th>
                <th>Khách</th>
                <th>Tổng</th>
                <th>TT</th>
              </tr>
            </thead>
            <tbody>
              {(d.recentOrders || []).map((o: any) => (
                <tr key={o.id}>
                  <td>{o.code}</td>
                  <td>{o.customer_name}</td>
                  <td>{money(o.total)}</td>
                  <td>
                    <span
                      className="badge"
                      style={{ background: "#eef6ff", color: "#2b6cb0" }}
                    >
                      {o.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="card" style={{ padding: 18 }}>
          <div style={{ fontWeight: 800, color: "#102A43", marginBottom: 10 }}>
            Yêu cầu sản phẩm chờ duyệt
          </div>

          {(d.pendingApprovals || []).map((a: any) => (
            <div
              key={a.id}
              style={{
                padding: "10px 0",
                borderBottom: "1px solid #eef2f6",
                display: "flex",
                justifyContent: "space-between",
                gap: 10,
              }}
            >
              <div>
                <div style={{ fontWeight: 600 }}>
                  {a.product?.name || a.proposed_data?.name || "Sản phẩm mới"}
                </div>
                <div style={{ fontSize: 12, color: "#627d98" }}>
                  {a.type} · {a.submitter?.name}
                </div>
              </div>

              <span
                className="badge"
                style={{ background: "#fff7e6", color: "#b7791f" }}
              >
                {a.status}
              </span>
            </div>
          ))}

          {(!d.pendingApprovals || d.pendingApprovals.length === 0) && (
            <div style={{ color: "#627d98" }}>Không có yêu cầu chờ duyệt.</div>
          )}
        </div>
      </div>
    </div>
  );
}
