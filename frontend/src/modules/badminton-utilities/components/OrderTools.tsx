import { useState } from "react";
import { api } from "../../../services/api";
import { money } from "../../../shared/ui/format";

import { problem, type Service } from "../services/shared";
export function ServiceLine({ value }: { value?: Service }) {
  return value ? (
    <div className="mu-line">
      {value.name} · {value.sku} · {value.kg} kg
      <br />
      Cước {money(value.price)} + công {money(value.fee)} / vợt
    </div>
  ) : null;
}
interface Reminder {
  sessions: number;
  enabled: boolean;
  due_at?: string;
  sent_at?: string;
}
type Row = { id: number; status: string; items?: { id: number; quantity: number; product_name: string; sku: string; stringing?: Service }[]; can_remind?: boolean; string_reminder?: Reminder | null };
export function OrderTools({
  order,
  customer = false,
  reload,
}: {
  order: Row;
  customer?: boolean;
  reload?: () => void;
}) {
  const [reminder, setReminder] = useState(order.string_reminder);
  const [sessions, setSessions] = useState(String(reminder?.sessions ?? 2));
  const [enabled, setEnabled] = useState(reminder?.enabled ?? false);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const lines = order.items?.filter((i) => i.stringing) ?? [];
  async function submit(cancel = false) {
    setBusy(true);
    setMsg("");
    try {
      if (cancel) {
        await api.post("/my/orders/" + order.id + "/cancel");
        reload?.();
      } else {
        const { data } = await api.put("/utilities/reminders/" + order.id, {
          sessions,
          enabled,
        });
        setReminder(data.data);
        setMsg("Đã lưu");
      }
    } catch (e) {
      setMsg(problem(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="mu mu-line">
      {lines.map((i) => (
        <div key={i.id}>
          <b>
            {i.quantity} × {i.product_name} · {i.sku}
          </b>
          <ServiceLine value={i.stringing} />
        </div>
      ))}
      {customer && lines.length > 0 && order.status === "pending" && (
        <button
          className="btn-outline"
          disabled={busy}
          onClick={() => {
            if (confirm("Hủy đơn này?")) void submit(true);
          }}
        >
          Hủy trước xác nhận
        </button>
      )}
      {customer &&
        order.can_remind &&
        !["cancelled", "returned"].includes(order.status) && (
          <details>
            <summary>
              Nhắc thay cước ·{" "}
              {reminder?.sent_at
                ? "Đã gửi"
                : reminder?.enabled
                  ? "Đang bật"
                  : "Tắt"}
            </summary>
            {!reminder?.sent_at && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void submit();
                }}
              >
                <label>
                  Buổi chơi / tuần
                  <input
                    type="number"
                    min={0}
                    max={100}
                    required
                    value={sessions}
                    onChange={(e) => setSessions(e.target.value)}
                  />
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={enabled}
                    onChange={(e) => setEnabled(e.target.checked)}
                  />{" "}
                  Nhận email
                </label>
                <p>
                  Sau{" "}
                  {Number(sessions) >= 3 ? 1 : Number(sessions) >= 1 ? 2 : 3}{" "}
                  tháng kể từ ngày hoàn thành.
                </p>
                {reminder?.enabled && reminder.due_at && (
                  <p>
                    Lịch đã lưu:{" "}
                    {new Date(reminder.due_at).toLocaleDateString("vi-VN")}
                  </p>
                )}
                <button className="btn-outline" disabled={busy}>
                  {busy ? "Đang lưu…" : "Lưu lịch"}
                </button>
              </form>
            )}
          </details>
        )}
      <span role="status">{msg}</span>
    </div>
  );
}
