import { useState } from "react";
import { Link } from "react-router-dom";
import { AdminPage, ExportButton, ListState, Pills, Stats } from "../../../shared/admin/AdminKit";
import { problemOf } from "../../../shared/admin/adminLogic";
import boxIcon from "../../../shared/admin/icons/box-blue.svg";
import checkIcon from "../../../shared/admin/icons/check-green.svg";
import clockIcon from "../../../shared/admin/icons/clock-amber.svg";
import listIcon from "../../../shared/admin/icons/list-teal.svg";
import plusIcon from "../../../shared/admin/icons/plus.svg";
import { saveCsv, useAdminList } from "../../../shared/admin/useAdminList";
import { useAuth } from "../../../shared/auth/AuthProvider";
import { OrderFilters } from "../components/OrderFilters";
import { OrderTable } from "../components/OrderTable";
import { moveOrder, type StaffOrder } from "../services/orderApi";
import {
  CHANNELS,
  dateTime,
  FILTERS,
  PAYMENT_METHOD,
  PAYMENT_STATUS,
  placeText,
  QUEUE_LABELS,
  STATUS_LABELS,
  statusLabel,
} from "../services/orderLogic";

/** Lists that need someone to act on them stand out. */
const URGENT = ["late", "cancel_requests", "needs_refund"];

export function AdminOrders() {
  const { user } = useAuth();
  const isAdmin = !!user?.roles.includes("ADMIN");
  const list = useAdminList<StaffOrder>("/admin/orders");
  const { params, filter, result } = list;
  const [busy, setBusy] = useState<number | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const counts = result?.counts ?? {};
  const pills = [
    { id: "", label: "Tất cả" },
    ...FILTERS.map((id) => ({ id: id as string, label: STATUS_LABELS[id], count: counts[id] })),
    ...URGENT.filter((id) => counts[id] > 0).map((id) => ({
      id,
      label: QUEUE_LABELS[id],
      count: counts[id],
      urgent: true,
    })),
  ];
  const confirm = async (order: StaffOrder) => {
    setBusy(order.id);
    try {
      await moveOrder(order.id, { status: "confirmed" });
      setNotice({ ok: true, text: `Đã duyệt đơn ${order.code}.` });
    } catch (e) {
      setNotice({ ok: false, text: problemOf(e) });
    } finally {
      await list.load();
      setBusy(null);
    }
  };
  const exportCsv = async () => saveCsv("don-hang", csvRows(await list.all()));

  return (
    <AdminPage
      title="Đơn hàng"
      actions={
        <>
          <ExportButton label="Xuất danh sách" run={exportCsv} />
          <Link className="ak-button is-primary" to="/admin/counter">
            <img src={plusIcon} alt="" />
            Tạo đơn tại quầy
          </Link>
        </>
      }
    >
      <Stats
        items={[
          { label: "Đơn hôm nay", value: result?.summary.today, unit: "đơn", icon: listIcon, tone: "teal" },
          { label: "Chờ duyệt", value: result?.summary.to_confirm, unit: "đơn", icon: clockIcon, tone: "amber" },
          { label: "Đang giao", value: result?.summary.shipping, unit: "đơn", icon: boxIcon, tone: "blue" },
          { label: "Hoàn tất", value: result?.summary.completed, unit: "đơn", icon: checkIcon, tone: "green" },
        ]}
      />
      {notice && (
        <p className={notice.ok ? "ak-ok" : "ak-alert"} role={notice.ok ? "status" : "alert"}>
          {notice.text}
        </p>
      )}
      <section className="ak-card" aria-label="Danh sách đơn hàng">
        <div className="ak-title">
          <h2>Danh sách đơn hàng</h2>
          <p>Duyệt đơn mới và theo dõi tiến độ đóng gói, giao hàng.</p>
          <Pills
            label="Lọc theo trạng thái"
            items={pills}
            value={params.get("queue") || params.get("status") || ""}
            onChange={(id) => filter(id in QUEUE_LABELS ? { queue: id, status: "" } : { status: id, queue: "" })}
          />
        </div>
        <OrderFilters list={list} counts={counts} isAdmin={isAdmin} />
        <ListState list={list} unit="đơn hàng" empty="Chưa có đơn hàng nào.">
          <OrderTable orders={result?.data ?? []} busy={busy} onConfirm={confirm} />
        </ListState>
      </section>
    </AdminPage>
  );
}

function csvRows(orders: StaffOrder[]) {
  const header = [
    "Mã đơn",
    "Thời gian",
    "Kênh",
    "Khách hàng",
    "Điện thoại",
    "Giao hàng",
    "Trạng thái",
    "Thanh toán",
    "Cách thanh toán",
    "Tổng tiền",
  ];
  const rows = orders.map((order) => [
    order.code,
    dateTime(order.created_at),
    CHANNELS[order.source],
    order.customer_name,
    order.customer_phone,
    placeText(order),
    statusLabel(order),
    PAYMENT_STATUS[order.payment_status],
    PAYMENT_METHOD[order.payment_method] ?? order.payment_method,
    Number(order.total),
  ]);
  return [header, ...rows];
}
