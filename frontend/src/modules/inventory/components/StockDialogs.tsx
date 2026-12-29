import { useEffect, useState, type FormEvent } from "react";
import { Dialog, SearchBox, Thumb } from "../../../shared/admin/AdminKit";
import { problemOf } from "../../../shared/admin/adminLogic";
import { dateTime } from "../../orders/services/orderLogic";
import { fetchMovements, findStock, receive, type Movement, type StockItem } from "../services/stockApi";
import { MOVEMENTS, receiptProblem, sellable, signed, type ReceiptLine } from "../services/stockLogic";
import "../inventory.css";

const detail = (item: StockItem) => [item.variant.name, item.variant.sku].filter(Boolean).join(" • ");
const lineOf = (item: StockItem): ReceiptLine => ({
  variant_id: item.variant_id, name: item.variant.product.name, detail: detail(item),
  quantity: String(Math.max(1, item.min_stock * 2 - sellable(item))),
});

export function ReceiptDialog({ first, onClose, onSaved }: { first: StockItem | null; onClose: () => void; onSaved: (message: string) => void }) {
  const [lines, setLines] = useState<ReceiptLine[]>(() => (first ? [lineOf(first)] : []));
  const [search, setSearch] = useState("");
  const [found, setFound] = useState<StockItem[]>([]);
  const [note, setNote] = useState("");
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const text = search.trim();
    let current = true;
    const timer = setTimeout(() => {
      if (!text) return setFound([]);
      findStock(text).then((items) => { if (current) setFound(items); }).catch((e) => { if (current) setProblem(problemOf(e)); });
    }, 300);
    return () => { current = false; clearTimeout(timer); };
  }, [search]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const wrong = receiptProblem(lines);
    if (wrong || busy) return setProblem(wrong ?? "");
    setBusy(true);
    setProblem("");
    try {
      onSaved(await receive(lines.map(({ variant_id, quantity }) => ({ variant_id, quantity: Number(quantity) })), note));
    } catch (error) {
      setProblem(problemOf(error));
      setBusy(false);
    }
  };

  return (
    <Dialog title="Tạo phiếu nhập" onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <div className="ak-form">
          <SearchBox value={search} onChange={setSearch} placeholder="Tìm tên hoặc mã SKU để thêm…" />
          {search.trim() && (
            <ul className="iv-found">
              {found.map((item) => {
                const added = lines.some((line) => line.variant_id === item.variant_id);
                return (
                  <li key={item.id}>
                    <button type="button" disabled={added} onClick={() => { setLines((now) => [...now, lineOf(item)]); setSearch(""); }}>
                      <Thumb product={item.variant.product} /><span><strong>{item.variant.product.name}</strong><small>{detail(item)}</small></span><b>{added ? "Đã thêm" : `Còn ${sellable(item)}`}</b>
                    </button>
                  </li>
                );
              })}
              {!found.length && <li><small>Chưa thấy mã nào khớp.</small></li>}
            </ul>
          )}
          <ul className="iv-lines">
            {lines.map((line) => (
              <li key={line.variant_id}>
                <span><strong>{line.name}</strong><small>{line.detail}</small></span>
                <input inputMode="numeric" aria-label={`Số lượng nhập ${line.name} ${line.detail}`} value={line.quantity} onChange={(e) => setLines((now) => now.map((row) => (row.variant_id === line.variant_id ? { ...row, quantity: e.target.value.replace(/\D/g, "").slice(0, 5) } : row)))} />
                <button type="button" className="ak-button is-small" aria-label={`Bỏ ${line.name} ${line.detail}`} onClick={() => setLines((now) => now.filter((row) => row.variant_id !== line.variant_id))}>Bỏ</button>
              </li>
            ))}
          </ul>
          <label>Ghi chú (nếu có)<input maxLength={500} placeholder="Nhà cung cấp, số phiếu giao" value={note} onChange={(e) => setNote(e.target.value)} /></label>
          {problem && <p className="ak-alert" role="alert">{problem}</p>}
        </div>
        <div className="ak-actions">
          <button type="button" className="ak-button" onClick={onClose}>Đóng</button>
          <button type="submit" className="ak-button is-primary" disabled={busy || !lines.length}>{busy ? "Đang nhập…" : "Nhập kho"}</button>
        </div>
      </form>
    </Dialog>
  );
}

export function StockDialog({ item, canReceive, onClose, onReceive }: { item: StockItem; canReceive: boolean; onClose: () => void; onReceive: () => void }) {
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
        {canReceive && <button type="button" className="ak-button is-primary" onClick={onReceive}>Nhập thêm</button>}
      </div>
    </Dialog>
  );
}
