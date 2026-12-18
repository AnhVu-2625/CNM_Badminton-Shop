import {
  ArrowRight,
  ArrowUpRight,
  Boxes,
  ChevronRight,
  ClipboardCheck,
  Clock3,
  Package,
  PackageCheck,
  ShieldCheck,
  ShoppingBag,
  TrendingUp,
} from "lucide-react";
import { Link } from "react-router-dom";
import "../../../shared/styles/management.css";
import { typeLabels } from "../../../shared/demo/index";
import { useManagement } from "../../../shared/management/context";
import { Badge, money } from "../../../shared/management/ui";
import { RevenueChart } from "../components/RevenueChart";
export function DashboardPanel() {
  const {
    admin,
    pendingRequests,
    working,
    base,
    revenue,
    state,
    lowStock,
    orders,
    actor,
    setSelected,
    setModal,
    orderTable,
  } = useManagement();
  return (
    <>
      <div className="mg-welcome-strip">
        <span className="mg-welcome-icon">
          <PackageCheck size={27} />
        </span>
        <div>
          <strong>
            {admin
              ? `${pendingRequests.length} yêu cầu sản phẩm đang chờ bạn phê duyệt`
              : `${working.length} đơn hàng được giao đang cần xử lý`}
          </strong>
          <span>
            {admin
              ? "Kiểm tra nội dung thay đổi trước khi áp dụng lên sản phẩm."
              : "Ưu tiên xác nhận đơn mới và chuẩn bị đơn đã thanh toán."}
          </span>
        </div>
        <Link to={base + (admin ? "/approvals" : "/orders")}>
          Xử lý ngay <ArrowUpRight size={17} />
        </Link>
      </div>
      <div className="mg-stat-grid">
        {(admin
          ? [
              {
                title: "Doanh thu đã hoàn thành",
                value: money(revenue),
                icon: TrendingUp,
                note: "Đơn hoàn thành & đã thanh toán",
                color: "teal",
              },
              {
                title: "Tổng đơn hàng",
                value: String(state.orders.length),
                icon: ShoppingBag,
                note: `${state.orders.filter((o) => o.status === "pending").length} đơn chờ xác nhận`,
                color: "blue",
              },
              {
                title: "Yêu cầu chờ duyệt",
                value: String(pendingRequests.length),
                icon: ClipboardCheck,
                note: "Thay đổi chưa được áp dụng",
                color: "amber",
              },
              {
                title: "Sản phẩm sắp hết",
                value: String(lowStock.length),
                icon: Boxes,
                note: "Tồn kho từ 5 sản phẩm trở xuống",
                color: "red",
              },
            ]
          : [
              {
                title: "Đơn được giao",
                value: String(orders.length),
                icon: ShoppingBag,
                note: "Chỉ đơn phụ trách bởi bạn",
                color: "teal",
              },
              {
                title: "Đơn cần xử lý",
                value: String(working.length),
                icon: Clock3,
                note: "Chờ xác nhận / đã xác nhận",
                color: "amber",
              },
              {
                title: "Yêu cầu đang chờ",
                value: String(
                  pendingRequests.filter((r) => r.author === actor).length,
                ),
                icon: ClipboardCheck,
                note: "Đề xuất sản phẩm của bạn",
                color: "blue",
              },
              {
                title: "Cảnh báo tồn kho",
                value: String(lowStock.length),
                icon: Boxes,
                note: "Kiểm tra trước khi chuẩn bị hàng",
                color: "red",
              },
            ]
        ).map((s) => (
          <article className="mg-stat" key={s.title}>
            <div>
              <span>{s.title}</span>
              <i className={"mg-stat-icon " + s.color}>
                <s.icon size={19} />
              </i>
            </div>
            <strong>{s.value}</strong>
            <small>{s.note}</small>
          </article>
        ))}
      </div>
      <div className="mg-dashboard-grid">
        <section className="mg-card">
          <div className="mg-card-heading">
            <div>
              <h2>{admin ? "Doanh thu theo ngày" : "Công việc cần ưu tiên"}</h2>
              <p>
                {admin
                  ? "Chỉ tính đơn hoàn thành, đã thanh toán"
                  : "Danh sách đơn được giao cho bạn"}
              </p>
            </div>
            <span className="mg-subtle">Tháng 12/2026</span>
          </div>
          {admin ? (
            <RevenueChart orders={state.orders} />
          ) : (
            <div className="mg-tasks">
              {working.map((o) => (
                <button
                  key={o.id}
                  onClick={() => {
                    setSelected(o.id);
                    setModal("order");
                  }}
                >
                  <span className="mg-task-icon">
                    <ShoppingBag size={18} />
                  </span>
                  <div>
                    <strong>
                      {o.code} · {o.customer}
                    </strong>
                    <small>
                      {o.stringing
                        ? "Có yêu cầu căng cước · Kiểm tra trước xác nhận"
                        : "Kiểm tra thông tin và chuẩn bị sản phẩm"}
                    </small>
                  </div>
                  <Badge status={o.status} />
                  <ChevronRight size={16} />
                </button>
              ))}
            </div>
          )}
        </section>
        <section className="mg-card">
          <div className="mg-card-heading">
            <div>
              <h2>{admin ? "Tình hình cửa hàng" : "Quyền làm việc của bạn"}</h2>
              <p>
                {admin
                  ? "Dữ liệu tổng hợp từ bản demo"
                  : "Thao tác theo phạm vi được cấp"}
              </p>
            </div>
            <ShieldCheck size={19} />
          </div>
          <div className="mg-summary-list">
            {(admin
              ? [
                  [
                    "Sản phẩm đang bán",
                    String(state.products.filter((p) => p.active).length),
                  ],
                  [
                    "Khách hàng",
                    String(
                      state.people.filter((p) => p.role === "CUSTOMER").length,
                    ),
                  ],
                  [
                    "Đơn đang giao",
                    String(
                      state.orders.filter((o) => o.status === "shipping")
                        .length,
                    ),
                  ],
                  [
                    "Mã giảm giá đang bật",
                    String(state.coupons.filter((c) => c.active).length),
                  ],
                ]
              : [
                  ["Sản phẩm", "Gửi yêu cầu, không tự duyệt"],
                  ["Đơn hàng", "Chỉ đơn được giao"],
                  ["Kho hàng", "Xem tồn & nhập hàng"],
                  ["Khách hàng", "Tra cứu thông tin"],
                  ["Phân quyền, doanh thu", "Không được truy cập"],
                ]
            ).map(([label, value]) => (
              <div key={label}>
                <span>{label}</span>
                <strong>{value}</strong>
              </div>
            ))}
          </div>
          <Link
            className="mg-panel-link"
            to={base + (admin ? "/reports" : "/approvals")}
          >
            {admin ? "Xem báo cáo chi tiết" : "Theo dõi yêu cầu của tôi"}
            <ArrowRight size={16} />
          </Link>
        </section>
      </div>
      <section className="mg-card mg-recent-orders">
        <div className="mg-card-heading">
          <div>
            <h2>{admin ? "Đơn hàng gần đây" : "Đơn hàng được phân công"}</h2>
            <p>Theo dõi và xử lý theo trạng thái</p>
          </div>
          <Link to={base + "/orders"}>
            Xem tất cả <ArrowRight size={15} />
          </Link>
        </div>
        {orderTable(orders.slice(0, 5), true)}
      </section>
      <div className="mg-dashboard-grid mg-bottom-grid">
        <section className="mg-card">
          <div className="mg-card-heading">
            <h2>Sản phẩm cần bổ sung</h2>
            <Link to={base + "/inventory"}>
              Xem kho <ArrowUpRight size={15} />
            </Link>
          </div>
          {lowStock.map((p) => (
            <div key={p.id} className="mg-stock-alert">
              <span className="mg-product-symbol">
                <Package size={19} />
              </span>
              <div>
                <strong>{p.name}</strong>
                <small>{p.sku}</small>
              </div>
              <span className="mg-stock-number">Còn {p.stock}</span>
            </div>
          ))}
        </section>
        <section className="mg-card">
          <div className="mg-card-heading">
            <h2>{admin ? "Hoạt động gần đây" : "Kết quả yêu cầu gần đây"}</h2>
          </div>
          {admin
            ? state.logs.slice(0, 4).map((l) => (
                <div className="mg-activity" key={l.id}>
                  <span />
                  <div>
                    <strong>{l.text}</strong>
                    <small>
                      {l.actor} · {new Date(l.date).toLocaleString("vi-VN")}
                    </small>
                  </div>
                </div>
              ))
            : state.requests
                .filter((r) => r.author === actor)
                .slice(0, 4)
                .map((r) => (
                  <div className="mg-request-summary" key={r.id}>
                    <div>
                      <strong>{r.name}</strong>
                      <small>{typeLabels[r.type]}</small>
                    </div>
                    <Badge status={r.status} request />
                  </div>
                ))}
        </section>
      </div>
    </>
  );
}
