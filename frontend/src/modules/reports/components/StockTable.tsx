import { useCallback, useEffect, useRef, useState } from "react";
import { toProblem } from "../../cart-checkout/services/cartApi";
import { Pager } from "../../orders/components/OrderParts";
import { fetchStock, type StockPage } from "../services/reportApi";
import { longDate, type Range } from "../services/reportLogic";
import { Panel } from "./ReportParts";

/** Stock now, with what came in and went out during the period. */
export function StockTable({ from, to }: Range) {
  const [low, setLow] = useState(false);
  const [page, setPage] = useState(1);
  const [stock, setStock] = useState<StockPage | null>(null);
  const [problem, setProblem] = useState("");
  const latest = useRef(0);
  const load = useCallback(() => {
    const ticket = ++latest.current;
    fetchStock({ from, to }, low, page)
      .then((next) => {
        if (ticket === latest.current) {
          setStock(next);
          setProblem("");
        }
      })
      .catch((e) => {
        if (ticket === latest.current) setProblem(toProblem(e).message);
      });
  }, [from, to, low, page]);
  useEffect(load, [load]);

  return (
    <Panel title="Tồn kho">
      <p className="rp-note">
        Số tồn là hiện tại. Cột nhập và xuất tính từ {longDate(from)} đến {longDate(to)}.
      </p>
      <label className="rp-check">
        <input
          type="checkbox"
          checked={low}
          onChange={(e) => {
            setLow(e.target.checked);
            setPage(1);
          }}
        />
        Chỉ hiện hàng sắp hết{stock ? ` (${stock.low_count})` : ""}
      </label>
      {problem && (
        <p className="rp-alert" role="alert">
          {problem}{" "}
          <button type="button" onClick={load}>
            Tải lại
          </button>
        </p>
      )}
      {!stock && !problem && <p role="status">Đang tải tồn kho…</p>}
      {stock &&
        !problem &&
        (stock.data.length ? (
          <Rows rows={stock.data} />
        ) : (
          <p className="rp-empty">{low ? "Không có sản phẩm nào sắp hết." : "Chưa có dữ liệu tồn kho."}</p>
        ))}
      {stock && <Pager page={stock.current_page} last={stock.last_page} onPage={setPage} />}
    </Panel>
  );
}

function Rows({ rows }: { rows: StockPage["data"] }) {
  return (
    <div className="rp-table" tabIndex={0} role="region" aria-label="Tồn kho, cuộn ngang được">
      <table>
        <thead>
          <tr>
            <th>Sản phẩm</th>
            <th className="rp-num">Bán được</th>
            <th className="rp-num">Đang giữ</th>
            <th className="rp-num">Tối thiểu</th>
            <th className="rp-num">Nhập</th>
            <th className="rp-num">Xuất</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.sku}>
              <td>
                <strong>{row.product}</strong>
                <small>{[row.variant, row.sku, !row.selling && "ngừng bán"].filter(Boolean).join(", ")}</small>
              </td>
              <td className="rp-num">
                <strong>{row.sellable}</strong>
                {row.low && <small className="rp-warn">Sắp hết</small>}
              </td>
              <td className="rp-num">{row.reserved}</td>
              <td className="rp-num">{row.min_stock}</td>
              <td className="rp-num">{row.moved_in}</td>
              <td className="rp-num">{row.moved_out}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
