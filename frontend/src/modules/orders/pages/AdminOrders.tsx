import { useState } from "react";
import { Link } from "react-router-dom";
import { AdminPage, Choice, ExportButton, ListState, Pills, SearchBox, Stats, Tag, type Tone } from "../../../shared/admin/AdminKit";
import { problemOf } from "../../../shared/admin/adminLogic";
import boxIcon from "../../../shared/admin/icons/box-blue.svg";
import calendarIcon from "../../../shared/admin/icons/calendar.svg";
import checkIcon from "../../../shared/admin/icons/check-green.svg";
import clockIcon from "../../../shared/admin/icons/clock-amber.svg";
import filterIcon from "../../../shared/admin/icons/filter.svg";
import listIcon from "../../../shared/admin/icons/list-teal.svg";
import plusIcon from "../../../shared/admin/icons/plus.svg";
import { saveCsv, useAdminList } from "../../../shared/admin/useAdminList";
import { useAuth } from "../../../shared/auth/AuthProvider";
import { money } from "../../../shared/ui/format";
import { deliveryText, shopToday } from "../../reports/services/reportLogic";
import { moveOrder, type StaffOrder } from "../services/orderApi";
import { dateTime, FILTERS, PAYMENT_METHOD, PAYMENT_STATUS, QUEUE_LABELS, STATUS_LABELS, statusLabel } from "../services/orderLogic";

/** Lists that need someone to act on them stand out. */
const URGENT = ["cancel_requests", "needs_refund"];
const TONES: Record<string, Tone> = { pending: "amber", confirmed: "blue", processing: "blue", shipping: "teal", completed: "green", cancelled: "red" };
const CHANNELS: Record<string, string> = { online: "Trực tuyến", pos: "Tại quầy" };
const place = (order: StaffOrder) => (order.source === "pos" ? "Nhận tại cửa hàng" : deliveryText(order.shipping_address) || order.customer_phone);

export function AdminOrders() {
  const { user } = useAuth();
  const isAdmin = !!user?.roles.includes("ADMIN");
  const list = useAdminList<StaffOrder>("/admin/orders");
  const { params, filter, result, search, setSearch } = list;
  const [busy, setBusy] = useState(0);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [custom, setCustom] = useState(false);

  const counts = result?.counts ?? {};
  const [from, to] = [params.get("from") || "", params.get("to") || ""];
  const today = shopToday();
  const range = custom || (from || to) && !(from === today && to === today) ? "custom" : from ? "today" : "";
  const pills = [
    { id: "", label: "Tất cả" },
    ...FILTERS.map((id) => ({ id: id as string, label: STATUS_LABELS[id], count: counts[id] })),
    ...URGENT.filter((id) => counts[id] > 0).map((id) => ({ id, label: QUEUE_LABELS[id], count: counts[id], urgent: true })),
  ];
  const queues = Object.entries(QUEUE_LABELS)
    .filter(([id]) => !isAdmin || !["mine", "my_work"].includes(id))
    .map(([id, label]): [string, string] => [id, `${label} (${counts[id] ?? 0})`]);
  const pickRange = (value: string) => {
    setCustom(value === "custom");
    if (value !== "custom") filter({ from: value && today, to: value && today });
  };
  const confirm = async (order: StaffOrder) => {
    setBusy(order.id);
    try {
      await moveOrder(order.id, { status: "confirmed" });
      setNotice({ ok: true, text: `Đã duyệt đơn ${order.code}.` });
    } catch (e) {
      setNotice({ ok: false, text: problemOf(e) });
    } finally {
      await list.load();
      setBusy(0);
    }
  };
  const save = async () => saveCsv("don-hang", [
    ["Mã đơn", "Thời gian", "Kênh", "Khách hàng", "Điện thoại", "Giao hàng", "Trạng thái", "Thanh toán", "Cách thanh toán", "Tổng tiền"],
    ...(await list.all()).map((o) => [o.code, dateTime(o.created_at), CHANNELS[o.source], o.customer_name, o.customer_phone, place(o), statusLabel(o),
      PAYMENT_STATUS[o.payment_status], PAYMENT_METHOD[o.payment_method] ?? o.payment_method, Number(o.total)]),
  ]);

  return (
    <AdminPage
      title="Đơn hàng"
      actions={<>
        <ExportButton label="Xuất danh sách" run={save} />
        <Link className="ak-button is-primary" to="/admin/counter"><img src={plusIcon} alt="" />Tạo đơn tại quầy</Link>
      </>}
    >
      <Stats items={[
        { label: "Đơn hôm nay", value: result?.summary.today, unit: "đơn", icon: listIcon, tone: "teal" },
        { label: "Chờ duyệt", value: result?.summary.to_confirm, unit: "đơn", icon: clockIcon, tone: "amber" },
        { label: "Đang giao", value: result?.summary.shipping, unit: "đơn", icon: boxIcon, tone: "blue" },
        { label: "Hoàn tất", value: result?.summary.completed, unit: "đơn", icon: checkIcon, tone: "green" },
      ]} />
      {notice && <p className={notice.ok ? "ak-ok" : "ak-alert"} role={notice.ok ? "status" : "alert"}>{notice.text}</p>}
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
        <div className="ak-tools">
          <SearchBox value={search} onChange={setSearch} placeholder="Tìm mã đơn, tên khách, SĐT…" />
          {range === "custom" && <>
            <input className="ak-date" type="date" aria-label="Từ ngày" max={to || undefined} value={from} onChange={(e) => filter({ from: e.target.value })} />
            <input className="ak-date" type="date" aria-label="Đến ngày" min={from || undefined} value={to} onChange={(e) => filter({ to: e.target.value })} />
          </>}
          <Choice label="Việc cần làm" value={params.get("queue") || ""} onChange={(queue) => filter({ queue, status: "" })} options={[["", "Mọi việc"], ...queues]} />
          <Choice label="Thời gian" icon={calendarIcon} value={range} onChange={pickRange} options={[["", "Mọi ngày"], ["today", "Hôm nay"], ["custom", "Chọn ngày"]]} />
          <Choice label="Thanh toán" value={params.get("payment_status") || ""} onChange={(payment_status) => filter({ payment_status })} options={[["", "Mọi thanh toán"], ...Object.entries(PAYMENT_STATUS)]} />
          <Choice label="Kênh bán" icon={filterIcon} value={params.get("source") || ""} onChange={(source) => filter({ source })} options={[["", "Tất cả kênh"], ...Object.entries(CHANNELS)]} />
        </div>
        <ListState list={list} unit="đơn hàng" empty="Chưa có đơn hàng nào.">
          <div className="ak-scroll" tabIndex={0} role="region" aria-label="Bảng đơn hàng, cuộn ngang được">
            <table className="ak-table">
              <thead><tr><th>Mã đơn / Thời gian</th><th>Khách hàng</th><th>Trạng thái</th><th>Thanh toán</th><th>Tổng tiền</th><th>Thao tác</th></tr></thead>
              <tbody>
                {result?.data.map((order) => {
                  const waiting = order.status === "pending" && order.next.includes("confirmed");
                  return (
                    <tr key={order.id} className={waiting ? "is-new" : undefined}>
                      <td><Link className="ak-code" to={`/admin/orders/${order.id}`}>{order.code}</Link><small>{dateTime(order.created_at)} • {CHANNELS[order.source]}</small></td>
                      <td><strong>{order.customer_name}</strong><small>{place(order)}</small></td>
                      <td>
                        <Tag tone={order.awaiting_payment ? "grey" : TONES[order.status] ?? "grey"}>{statusLabel(order)}</Tag>
                        {order.cancel_requested_at && <small className="is-low">Khách yêu cầu hủy</small>}
                        {order.assignee && <small>{order.assignee.name}{!order.assignee.available && order.next.length > 0 && " (không còn xử lý đơn)"}</small>}
                      </td>
                      <td>{PAYMENT_STATUS[order.payment_status]}{order.needs_refund ? <small className="is-low">Cần hoàn tiền</small> : <small>{PAYMENT_METHOD[order.payment_method]}</small>}</td>
                      <td><strong>{money(Number(order.total))}</strong><small>{order.items.reduce((sum, line) => sum + line.quantity, 0)} sản phẩm</small></td>
                      <td>{waiting
                        ? <button type="button" className="ak-button is-primary is-small" aria-label={`Duyệt đơn ${order.code}`} disabled={!!busy} onClick={() => confirm(order)}>{busy === order.id ? "Đang duyệt…" : "Duyệt đơn"}</button>
                        : <Link className="ak-button is-small" aria-label={`Chi tiết ${order.code}`} to={`/admin/orders/${order.id}`}>Chi tiết</Link>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </ListState>
      </section>
    </AdminPage>
  );
}
