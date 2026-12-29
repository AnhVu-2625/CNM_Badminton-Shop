import { isAxiosError } from "axios";
import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Dialog, Thumb } from "../../../shared/admin/AdminKit";
import { problemOf } from "../../../shared/admin/adminLogic";
import { dateTime } from "../../orders/services/orderLogic";
import { correct, fetchMovements, type Movement, type StockItem } from "../services/stockApi";
import { countProblem, MOVEMENTS, REASONS, sellable, signed } from "../services/stockLogic";
import "../inventory.css";

const detail = (item: StockItem) => [item.variant.name, item.variant.sku].filter(Boolean).join(" • ");
/** Staff type what is really on the shelf; the difference goes to the stock history with its reason. */
export function CorrectionDialog({ item, onClose, onSaved }: { item: StockItem; onClose: () => void; onSaved: (message: string) => void }) {
  const [recorded, setRecorded] = useState(item.quantity);
  const [counted, setCounted] = useState(String(item.quantity));
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const wrong = countProblem(counted, item.reserved_quantity);
  const change = wrong ? 0 : Number(counted) - recorded;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const missing = wrong ?? (!change ? "Số lượng chưa thay đổi." : !reason ? "Chọn lý do sửa số lượng." : null);
    if (missing) return setProblem(missing);
    setBusy(true);
    setProblem("");
    try {
      onSaved(`${item.variant.product.name}: ${await correct(item.variant_id, change, recorded, [reason, note.trim()].filter(Boolean).join(". "))}`);
    } catch (error) {
      const latest = isAxiosError(error) && error.response?.status === 409 ? error.response.data.quantity : undefined;
      if (typeof latest === "number") setRecorded(latest);
      setProblem(problemOf(error));
      setBusy(false);
    }
  };

  return (
    <Dialog title="Sửa số lượng" onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <div className="ak-form">
          <div className="ak-item"><Thumb product={item.variant.product} /><span><strong>{item.variant.product.name}</strong><small> {detail(item)}</small></span></div>
          <p>Hệ thống đang ghi <strong>{recorded}</strong>{item.reserved_quantity > 0 && `, trong đó giữ cho đơn ${item.reserved_quantity}`}.</p>
          <label>Số lượng thực tế trong kho<input inputMode="numeric" autoFocus value={counted} onFocus={(e) => e.target.select()} onChange={(e) => setCounted(e.target.value.replace(/\D/g, "").slice(0, 5))} /></label>
          {change !== 0 && <p role="status">{change > 0 ? "Tăng" : "Giảm"} <strong>{Math.abs(change).toLocaleString("vi-VN")}</strong> so với hệ thống.</p>}
          <label>Lý do<select value={reason} onChange={(e) => setReason(e.target.value)}><option value="">Chọn lý do</option>{REASONS.map((text) => <option key={text}>{text}</option>)}</select></label>
          {reason === REASONS[1] && <p className="iv-hint">Sửa ở đây không ghi doanh thu. Để có doanh thu, hãy <Link to="/admin/counter">tạo đơn tại quầy</Link>, kho sẽ tự trừ và bạn không cần sửa số lượng nữa.</p>}
          <label>Ghi chú (nếu có)<input maxLength={400} value={note} onChange={(e) => setNote(e.target.value)} /></label>
          {problem && <p className="ak-alert" role="alert">{problem}</p>}
        </div>
        <div className="ak-actions">
          <button type="button" className="ak-button" onClick={onClose}>Đóng</button>
          <button type="submit" className="ak-button is-primary" disabled={busy}>{busy ? "Đang lưu…" : "Lưu số lượng"}</button>
        </div>
      </form>
    </Dialog>
  );
}

export function StockDialog({ item, canReceive, onClose, onReceive, onCorrect }: { item: StockItem; canReceive: boolean; onClose: () => void; onReceive: () => void; onCorrect: () => void }) {
  const [moves, setMoves] = useState<Movement[] | null>(null);
  const [problem, setProblem] = useState("");
  useEffect(() => { fetchMovements(item.id).then((data) => setMoves(data.movements)).catch((e) => setProblem(problemOf(e))); }, [item.id]);
  return (
    <Dialog title="Chi tiết tồn kho" onClose={onClose}>
      <div className="ak-form">
        <div className="ak-item"><Thumb product={item.variant.product} /><span><strong>{item.variant.product.name}</strong><small> {detail(item)}</small></span></div>
        <p>Trong kho {item.quantity}, đang giữ cho đơn {item.reserved_quantity}, còn bán được <strong>{sellable(item)}</strong>. Ngưỡng an toàn {item.min_stock}.</p>
        <h3>Biến động gần đây</h3>
        {problem && <p className="ak-alert" role="alert">{problem}</p>}
        {!moves && !problem && <p role="status">Đang tải…</p>}
        {moves && !moves.length && <p><small>Chưa có lần nhập hay bán nào được ghi lại.</small></p>}
        <ul className="iv-moves">
          {moves?.map((move, i) => (
            <li key={i}><span><strong>{MOVEMENTS[move.type] ?? move.type}</strong><small>{[dateTime(move.at), move.actor, move.note].filter(Boolean).join(" • ")}</small></span><b>{signed(move.quantity)}</b></li>
          ))}
        </ul>
      </div>
      <div className="ak-actions">
        <button type="button" className="ak-button" onClick={onClose}>Đóng</button>
        {canReceive && <button type="button" className="ak-button" onClick={onCorrect}>Sửa số lượng</button>}
        {canReceive && <button type="button" className="ak-button is-primary" onClick={onReceive}>Nhập thêm</button>}
      </div>
    </Dialog>
  );
}
