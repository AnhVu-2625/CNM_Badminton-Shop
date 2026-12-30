import { useState } from "react";
import { toProblem } from "../../cart-checkout/services/cartApi";
import { downloadCsv } from "../services/reportApi";
import { EXPORTS, type ExportType, type Range } from "../services/reportLogic";
import { Panel } from "./ReportParts";

export function CsvDownload({ from, to }: Range) {
  const [type, setType] = useState<ExportType>("revenue");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const download = async () => {
    setBusy(true);
    setMessage(null);
    try {
      await downloadCsv(type, { from, to });
      setMessage({ ok: true, text: "Đã tải file CSV." });
    } catch (e) {
      setMessage({ ok: false, text: toProblem(e).message });
    } finally {
      setBusy(false);
    }
  };
  return (
    <Panel title="Xuất CSV">
      <div className="rp-export" id="rp-export">
        <label>
          Nội dung
          <select
            className="input"
            value={type}
            onChange={(e) => {
              setType(e.target.value as ExportType);
              setMessage(null);
            }}
          >
            {Object.entries(EXPORTS).map(([id, { label }]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="btn-primary" disabled={busy} onClick={download}>
          {busy ? "Đang xuất…" : "Tải file CSV"}
        </button>
      </div>
      {message && (
        <p className={message.ok ? "rp-note" : "rp-alert"} role={message.ok ? "status" : "alert"}>
          {message.text}
        </p>
      )}
    </Panel>
  );
}
