import { useState } from "react";
import { Choice, SearchBox } from "../../../shared/admin/AdminKit";
import calendarIcon from "../../../shared/admin/icons/calendar.svg";
import filterIcon from "../../../shared/admin/icons/filter.svg";
import type { useAdminList } from "../../../shared/admin/useAdminList";
import { shopToday } from "../../reports/services/reportLogic";
import type { StaffOrder } from "../services/orderApi";
import { CHANNELS, PAYMENT_STATUS, QUEUE_LABELS } from "../services/orderLogic";

type Props = {
  list: ReturnType<typeof useAdminList<StaffOrder>>;
  counts: Record<string, number>;
  isAdmin: boolean;
};

/** Search box and drop-down filters above the staff list. They write to the address bar through the list. */
export function OrderFilters({ list: { params, filter, search, setSearch }, counts, isAdmin }: Props) {
  const [custom, setCustom] = useState(false);
  const from = params.get("from") || "";
  const to = params.get("to") || "";
  const today = shopToday();
  const range = rangeOf(from, to, today, custom);
  const pickRange = (value: string) => {
    setCustom(value === "custom");
    if (value !== "custom") filter({ from: value && today, to: value && today });
  };
  // Orders are not assigned to admins, so the lists about "me" are for employees only.
  const queues = Object.entries(QUEUE_LABELS)
    .filter(([id]) => !isAdmin || !["mine", "my_work"].includes(id))
    .map(([id, label]): [string, string] => [id, `${label} (${counts[id] ?? 0})`]);

  return (
    <div className="ak-tools">
      <SearchBox value={search} onChange={setSearch} placeholder="Tìm mã đơn, tên khách, SĐT…" />
      {range === "custom" && (
        <>
          <input
            className="ak-date"
            type="date"
            aria-label="Từ ngày"
            max={to || undefined}
            value={from}
            onChange={(e) => filter({ from: e.target.value })}
          />
          <input
            className="ak-date"
            type="date"
            aria-label="Đến ngày"
            min={from || undefined}
            value={to}
            onChange={(e) => filter({ to: e.target.value })}
          />
        </>
      )}
      <Choice
        label="Việc cần làm"
        value={params.get("queue") || ""}
        onChange={(queue) => filter({ queue, status: "" })}
        options={[["", "Mọi việc"], ...queues]}
      />
      <Choice
        label="Thời gian"
        icon={calendarIcon}
        value={range}
        onChange={pickRange}
        options={[
          ["", "Mọi ngày"],
          ["today", "Hôm nay"],
          ["custom", "Chọn ngày"],
        ]}
      />
      <Choice
        label="Thanh toán"
        value={params.get("payment_status") || ""}
        onChange={(payment_status) => filter({ payment_status })}
        options={[["", "Mọi thanh toán"], ...Object.entries(PAYMENT_STATUS)]}
      />
      <Choice
        label="Kênh bán"
        icon={filterIcon}
        value={params.get("source") || ""}
        onChange={(source) => filter({ source })}
        options={[["", "Tất cả kênh"], ...Object.entries(CHANNELS)]}
      />
    </div>
  );
}

/** Which entry of the date filter matches the dates in the address bar. */
function rangeOf(from: string, to: string, today: string, custom: boolean) {
  if (custom) return "custom";
  if (!from && !to) return "";
  return from === today && to === today ? "today" : "custom";
}
